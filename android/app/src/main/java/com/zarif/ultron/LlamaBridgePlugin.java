package com.zarif.ultron;

import android.app.ActivityManager;
import android.content.Context;
import android.os.Build;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import java.nio.charset.StandardCharsets;
import java.security.KeyStore;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.regex.Pattern;

/**
 * Native local-model bridge for Ultron.
 * - Downloads GGUF files from huggingface.co only, into the app-private files dir.
 * - Loads them with llama.cpp (libultron_llama.so) and generates text on the CPU.
 * No file outside the app-private models folder can be read or deleted.
 */
@CapacitorPlugin(name = "LlamaBridge")
public class LlamaBridgePlugin extends Plugin {
    private static final Pattern SAFE_NAME = Pattern.compile("^[A-Za-z0-9._-]{1,80}\\.gguf$");
    private static final String ALLOWED_PREFIX = "https://huggingface.co/";

    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final AtomicBoolean cancelled = new AtomicBoolean(false);
    private volatile HttpURLConnection activeConnection = null;

    private File modelsDir() {
        File dir = new File(getContext().getFilesDir(), "models");
        if (!dir.exists()) dir.mkdirs();
        return dir;
    }

    private File safeModelFile(String fileName) throws IOException {
        if (fileName == null || !SAFE_NAME.matcher(fileName).matches()) {
            throw new IOException("Invalid model file name.");
        }
        File dir = modelsDir();
        File f = new File(dir, fileName);
        String dirPath = dir.getCanonicalPath() + File.separator;
        if (!f.getCanonicalPath().startsWith(dirPath)) {
            throw new IOException("Invalid model path.");
        }
        return f;
    }

    @PluginMethod
    public void getDeviceInfo(PluginCall call) {
        JSObject ret = new JSObject();
        ActivityManager am = (ActivityManager) getContext().getSystemService(Context.ACTIVITY_SERVICE);
        ActivityManager.MemoryInfo mi = new ActivityManager.MemoryInfo();
        long ramMb = 0;
        if (am != null) {
            am.getMemoryInfo(mi);
            ramMb = mi.totalMem / (1024L * 1024L);
        }
        ret.put("platform", Build.VERSION.SDK_INT >= 31 ? "android" : "android");
        ret.put("ramMb", ramMb);
        ret.put("cores", Runtime.getRuntime().availableProcessors());
        ret.put("abi", Build.SUPPORTED_ABIS.length > 0 ? Build.SUPPORTED_ABIS[0] : "unknown");
        ret.put("sdkInt", Build.VERSION.SDK_INT);
        ret.put("nativeEngine", LlamaJni.isAvailable());
        ret.put("engineVersion", LlamaJni.isAvailable() ? LlamaJni.nativeVersion() : ("engine missing: " + LlamaJni.loadError()));
        call.resolve(ret);
    }

    @PluginMethod
    public void modelReady(PluginCall call) {
        JSObject ret = new JSObject();
        try {
            File f = safeModelFile(call.getString("fileName"));
            ret.put("exists", f.isFile());
            ret.put("bytes", f.isFile() ? f.length() : 0);
        } catch (IOException e) {
            ret.put("exists", false);
            ret.put("bytes", 0);
        }
        call.resolve(ret);
    }

    @PluginMethod
    public void downloadModel(PluginCall call) {
        final String urlStr = call.getString("url");
        final String fileName = call.getString("fileName");
        final String expectedSha = call.getString("sha256", "");
        if (urlStr == null || !urlStr.startsWith(ALLOWED_PREFIX)) {
            call.reject("Only Hugging Face (https://huggingface.co) downloads are allowed.");
            return;
        }
        final File target;
        final File part;
        try {
            target = safeModelFile(fileName);
            part = new File(target.getParentFile(), target.getName() + ".part");
        } catch (IOException e) {
            call.reject(e.getMessage());
            return;
        }
        cancelled.set(false);
        executor.execute(() -> {
            HttpURLConnection conn = null;
            try {
                URL url = new URL(urlStr);
                conn = (HttpURLConnection) url.openConnection();
                activeConnection = conn;
                conn.setConnectTimeout(20000);
                conn.setReadTimeout(30000);
                conn.setInstanceFollowRedirects(true);
                conn.setRequestProperty("User-Agent", "Ultron/1.1 (Android)");
                // Resume support: a stopped download keeps its ".part" file. Ask the server
                // for the remaining bytes only. If the server ignores Range, start again.
                long existing = (part.exists() && part.isFile()) ? part.length() : 0;
                if (existing > 0) conn.setRequestProperty("Range", "bytes=" + existing + "-");
                int code = conn.getResponseCode();
                boolean resume = existing > 0 && code == HttpURLConnection.HTTP_PARTIAL;
                if (existing > 0 && code == HttpURLConnection.HTTP_OK) {
                    existing = 0;
                    resume = false;
                } else if (code != HttpURLConnection.HTTP_OK && code != HttpURLConnection.HTTP_PARTIAL) {
                    throw new IOException("Hugging Face returned HTTP " + code);
                }
                long contentLength = conn.getContentLengthLong();
                long total = resume ? existing + contentLength : contentLength;
                java.security.MessageDigest digest;
                try {
                    digest = java.security.MessageDigest.getInstance("SHA-256");
                } catch (Exception e) {
                    throw new IOException("SHA-256 is not available on this device.");
                }
                try (InputStream in = new BufferedInputStream(conn.getInputStream(), 128 * 1024);
                     FileOutputStream out = new FileOutputStream(part, resume)) {
                    byte[] buf = new byte[128 * 1024];
                    long loaded = existing;
                    long lastSent = 0;
                    if (resume) {
                        // Feed the bytes already on disk into the checksum before new bytes.
                        try (InputStream old = new BufferedInputStream(new java.io.FileInputStream(part), 128 * 1024)) {
                            int m;
                            while ((m = old.read(buf)) > 0) digest.update(buf, 0, m);
                        }
                        JSObject p = new JSObject();
                        p.put("loaded", existing);
                        p.put("total", total > 0 ? total : existing);
                        p.put("done", false);
                        notifyListeners("downloadProgress", p);
                    }
                    int n;
                    while ((n = in.read(buf)) > 0) {
                        if (cancelled.get()) throw new IOException("cancelled");
                        out.write(buf, 0, n);
                        digest.update(buf, 0, n);
                        loaded += n;
                        long now = System.currentTimeMillis();
                        if (now - lastSent > 250 || (total > 0 && loaded >= total)) {
                            lastSent = now;
                            JSObject p = new JSObject();
                            p.put("loaded", loaded);
                            p.put("total", total > 0 ? total : loaded);
                            p.put("done", false);
                            notifyListeners("downloadProgress", p);
                        }
                    }
                    out.flush();
                    if (total > 0 && loaded != total) {
                        throw new IOException("Download stopped early (" + loaded + " of " + total + " bytes)");
                    }
                    if (expectedSha != null && expectedSha.length() == 64) {
                        StringBuilder sb = new StringBuilder();
                        for (byte b : digest.digest()) sb.append(String.format("%02x", b));
                        if (!sb.toString().equalsIgnoreCase(expectedSha)) {
                            throw new IOException("Checksum mismatch. The downloaded file is not the expected model and was deleted.");
                        }
                    }
                    if (part.exists() && !part.renameTo(target)) {
                        throw new IOException("Could not save the model file.");
                    }
                    JSObject done = new JSObject();
                    done.put("loaded", loaded);
                    done.put("total", total > 0 ? total : loaded);
                    done.put("done", true);
                    notifyListeners("downloadProgress", done);
                    JSObject ret = new JSObject();
                    ret.put("path", target.getAbsolutePath());
                    ret.put("bytes", loaded);
                    call.resolve(ret);
                }
            } catch (Exception e) {
                String msg = e.getMessage() == null ? e.toString() : e.getMessage();
                // Keep the ".part" file on cancel or network errors so the next try resumes.
                // Delete it only when the checksum failed, so a bad file is never resumed.
                if (msg.startsWith("Checksum mismatch")) part.delete();
                if ("cancelled".equals(msg)) msg = "Download cancelled.";
                JSObject errObj = new JSObject();
                errObj.put("done", true);
                errObj.put("error", msg);
                notifyListeners("downloadProgress", errObj);
                call.reject("Download failed: " + msg);
            } finally {
                activeConnection = null;
                if (conn != null) conn.disconnect();
            }
        });
    }

    @PluginMethod
    public void cancelDownload(PluginCall call) {
        cancelled.set(true);
        HttpURLConnection c = activeConnection;
        if (c != null) c.disconnect();
        call.resolve();
    }

    @PluginMethod
    public void deleteModel(PluginCall call) {
        try {
            LlamaJni.nativeUnload();
            File f = safeModelFile(call.getString("fileName"));
            if (f.exists() && !f.delete()) {
                call.reject("Could not delete the model file.");
                return;
            }
            File part = new File(f.getParentFile(), f.getName() + ".part");
            if (part.exists()) part.delete();
            call.resolve();
        } catch (IOException e) {
            call.reject(e.getMessage());
        }
    }

    @PluginMethod
    public void loadModel(PluginCall call) {
        final String fileName = call.getString("fileName");
        final int nCtx = call.getInt("nCtx", 2048);
        final int nThreads = call.getInt("nThreads", 2);
        if (!LlamaJni.isAvailable()) {
            call.reject("The native llama.cpp engine is not available in this build (" + LlamaJni.loadError() + ").");
            return;
        }
        final File f;
        try {
            f = safeModelFile(fileName);
        } catch (IOException e) {
            call.reject(e.getMessage());
            return;
        }
        if (!f.isFile()) {
            call.reject("Model file is not on the device. Download it first.");
            return;
        }
        executor.execute(() -> {
            String err = LlamaJni.nativeLoad(f.getAbsolutePath(), nCtx, nThreads);
            if (err != null) {
                call.reject(err);
                return;
            }
            JSObject ret = new JSObject();
            ret.put("loaded", true);
            ret.put("nCtx", nCtx);
            call.resolve(ret);
        });
    }

    @PluginMethod
    public void generate(PluginCall call) {
        final String prompt = call.getString("prompt", "");
        final int maxTokens = call.getInt("maxTokens", 256);
        final float temperature = call.getFloat("temperature", 0.7f);
        if (!LlamaJni.isAvailable()) {
            call.reject("The native llama.cpp engine is not available in this build.");
            return;
        }
        executor.execute(() -> {
            String out = LlamaJni.nativeGenerate(prompt, maxTokens, temperature);
            if (out != null && out.startsWith("ERR:")) {
                call.reject(out.substring(4));
                return;
            }
            JSObject ret = new JSObject();
            ret.put("text", out == null ? "" : out);
            call.resolve(ret);
        });
    }

    // ---------- Android Keystore secret vault ----------
    // API keys are wrapped by a non-exportable AES-256-GCM key that lives in the
    // Android Keystore (hardware-backed where available). Payload: v2.<iv>.<ct>.

    private static final String KS_PROVIDER = "AndroidKeyStore";
    private static final String KS_ALIAS = "ultron_secret_wrap_v1";

    private synchronized SecretKey wrapKey() throws Exception {
        KeyStore ks = KeyStore.getInstance(KS_PROVIDER);
        ks.load(null);
        java.security.Key existing = ks.getKey(KS_ALIAS, null);
        if (existing instanceof SecretKey) return (SecretKey) existing;
        KeyGenerator kg = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KS_PROVIDER);
        KeyGenParameterSpec spec = new KeyGenParameterSpec.Builder(
                KS_ALIAS,
                KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .setRandomizedEncryptionRequired(true)
                .build();
        kg.init(spec);
        return kg.generateKey();
    }

    @PluginMethod
    public void vaultStatus(PluginCall call) {
        JSObject ret = new JSObject();
        try {
            SecretKey k = wrapKey();
            ret.put("available", k != null);
            ret.put("backend", "Android Keystore AES-256-GCM");
        } catch (Exception e) {
            ret.put("available", false);
            ret.put("backend", e.getMessage() == null ? e.toString() : e.getMessage());
        }
        call.resolve(ret);
    }

    @PluginMethod
    public void wrapSecret(PluginCall call) {
        final String plain = call.getString("plain");
        if (plain == null) {
            call.reject("Missing secret.");
            return;
        }
        executor.execute(() -> {
            try {
                SecretKey key = wrapKey();
                Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
                c.init(Cipher.ENCRYPT_MODE, key);
                byte[] iv = c.getIV();
                byte[] ct = c.doFinal(plain.getBytes(StandardCharsets.UTF_8));
                String payload = "v2." + Base64.encodeToString(iv, Base64.NO_WRAP) + "." + Base64.encodeToString(ct, Base64.NO_WRAP);
                JSObject ret = new JSObject();
                ret.put("payload", payload);
                call.resolve(ret);
            } catch (Exception e) {
                call.reject(e.getMessage() == null ? e.toString() : e.getMessage());
            }
        });
    }

    @PluginMethod
    public void unwrapSecret(PluginCall call) {
        final String payload = call.getString("payload");
        if (payload == null) {
            call.reject("Missing payload.");
            return;
        }
        executor.execute(() -> {
            try {
                String[] parts = payload.split("\\.");
                if (parts.length != 3 || !"v2".equals(parts[0])) throw new IOException("Unknown secret format.");
                byte[] iv = Base64.decode(parts[1], Base64.NO_WRAP);
                byte[] ct = Base64.decode(parts[2], Base64.NO_WRAP);
                SecretKey key = wrapKey();
                Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
                c.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(128, iv));
                byte[] pt = c.doFinal(ct);
                JSObject ret = new JSObject();
                ret.put("plain", new String(pt, StandardCharsets.UTF_8));
                call.resolve(ret);
            } catch (Exception e) {
                call.reject(e.getMessage() == null ? e.toString() : e.getMessage());
            }
        });
    }

    @PluginMethod
    public void unloadModel(PluginCall call) {
        executor.execute(() -> {
            LlamaJni.nativeCancel();
            LlamaJni.nativeUnload();
            call.resolve();
        });
    }
}
