package com.zarif.ultron;

/** Thin Java side of the native llama.cpp bridge. */
public final class LlamaJni {
    private static boolean loaded = false;
    private static String loadError = "";

    static {
        try {
            System.loadLibrary("ultron_llama");
            loaded = true;
        } catch (Throwable t) {
            loaded = false;
            loadError = t.getMessage() == null ? t.toString() : t.getMessage();
        }
    }

    private LlamaJni() {}

    public static boolean isAvailable() {
        return loaded;
    }

    public static String loadError() {
        return loadError;
    }

    public static native String nativeVersion();
    /** Returns null on success, or a readable error message. */
    public static native String nativeLoad(String path, int nCtx, int nThreads);
    /** Returns the generated text, or a readable error message prefixed with "ERR:". */
    public static native String nativeGenerate(String prompt, int maxTokens, float temperature);
    public static native void nativeCancel();
    public static native void nativeUnload();
}
