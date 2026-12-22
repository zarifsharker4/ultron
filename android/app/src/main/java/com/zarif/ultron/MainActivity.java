package com.zarif.ultron;

import android.content.Intent;
import android.net.Uri;
import android.net.http.SslError;
import android.os.Bundle;
import android.webkit.SslErrorHandler;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;

import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;

public class MainActivity extends BridgeActivity {
    private boolean fallbackShown = false;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(LlamaBridgePlugin.class);
        registerPlugin(ScreenBridgePlugin.class);
        super.onCreate(savedInstanceState);
        hardenWebView();
    }

    private static boolean isAllowedExternal(String url) {
        String[] hosts = {
            "https://github.com/",
            "https://objects.githubusercontent.com/",
            "https://huggingface.co/",
            "https://ultron-g9ekwu.freebuff.site/"
        };
        for (String h : hosts) if (url.startsWith(h)) return true;
        return false;
    }

    /**
     * Visible error page drawn inside the WebView when the packaged app files cannot load.
     * The app must never show a blank screen.
     */
    private void showFallback(WebView view, String detail) {
        if (fallbackShown) return;
        fallbackShown = true;
        String safe = detail == null ? "unknown error" : detail.replace("&", "&amp;").replace("<", "&lt;");
        String html = "<!doctype html><html><head><meta charset='utf-8'>"
            + "<meta name='viewport' content='width=device-width,initial-scale=1'></head>"
            + "<body style='margin:0;background:#040203;color:#efe6e8;font-family:monospace;padding:24px;line-height:1.6'>"
            + "<div style='border:1px solid #52182a;border-left:3px solid #e11d3a;padding:18px;max-width:520px'>"
            + "<h1 style='color:#ff2d4d;font-size:16px;letter-spacing:3px;margin:0 0 12px'>ULTRON COULD NOT START</h1>"
            + "<p>The app files inside the APK did not load.</p>"
            + "<p style='color:#9b7f87;word-break:break-all;font-size:12px'>" + safe + "</p>"
            + "<p>Close the app and open it again. If it still fails, reinstall the latest APK.</p>"
            + "<button onclick='location.href=&quot;https://localhost/&quot;' "
            + "style='background:#e11d3a;color:#000;border:0;padding:10px 18px;font-family:monospace;"
            + "font-weight:bold;letter-spacing:1px'>RETRY</button>"
            + "</div></body></html>";
        view.loadDataWithBaseURL(null, html, "text/html", "utf-8", null);
    }

    /**
     * Hardened WebView: no file access, no mixed content, no debugging, strict TLS.
     * IMPORTANT: it must keep Capacitor's BridgeWebViewClient behaviour. Capacitor serves the
     * packaged web app from https://localhost through shouldInterceptRequest() on that client.
     * Replacing the client with a plain WebViewClient removes the local server, so the WebView
     * tries to reach a real localhost over the network, gets ERR_CONNECTION_REFUSED and shows
     * nothing. That was the "installs but does not load" bug. We now extend the Capacitor
     * client and only override navigation, SSL and error handling.
     */
    private void hardenWebView() {
        WebView.setWebContentsDebuggingEnabled(false);
        Bridge bridge = getBridge();
        if (bridge == null) return;
        final WebView webView = bridge.getWebView();
        if (webView == null) return;
        WebSettings s = webView.getSettings();
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setGeolocationEnabled(false);
        s.setSaveFormData(false);
        s.setMediaPlaybackRequiresUserGesture(true);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setSupportMultipleWindows(false);
        s.setDomStorageEnabled(true);
        s.setJavaScriptEnabled(true);
        s.setDatabaseEnabled(true);
        s.setLoadsImagesAutomatically(true);
        webView.setHapticFeedbackEnabled(false);
        webView.setVerticalScrollBarEnabled(false);
        webView.setBackgroundColor(0xFF040203);

        BridgeWebViewClient capClient = new BridgeWebViewClient(bridge) {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                String url = request.getUrl() == null ? "" : request.getUrl().toString();
                // The packaged app and its own routes stay inside the WebView.
                if (url.startsWith("https://localhost") || url.startsWith("file:///android_asset/")) {
                    fallbackShown = false;
                    return super.shouldOverrideUrlLoading(view, request);
                }
                // Known outside links (APK download, model pages) open in the device browser.
                if (isAllowedExternal(url)) {
                    try {
                        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        startActivity(i);
                    } catch (Exception ignored) { }
                }
                return true;
            }

            @Override
            public void onReceivedSslError(WebView view, SslErrorHandler handler, SslError error) {
                handler.cancel();
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request != null && request.isForMainFrame()) {
                    String desc = error != null && error.getDescription() != null ? String.valueOf(error.getDescription()) : "load error";
                    String url = request.getUrl() != null ? request.getUrl().toString() : "";
                    if (!url.startsWith("data:")) showFallback(view, desc + " [" + url + "]");
                    return;
                }
                super.onReceivedError(view, request, error);
            }
        };
        bridge.setWebViewClient(capClient);
    }
}
