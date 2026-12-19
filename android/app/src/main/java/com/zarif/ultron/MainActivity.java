package com.zarif.ultron;

import android.content.Intent;
import android.graphics.Bitmap;
import android.net.Uri;
import android.net.http.SslError;
import android.os.Bundle;
import android.webkit.SslErrorHandler;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(LlamaBridgePlugin.class);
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

    /** Hardened WebView: no file access, no mixed content, no debugging, strict TLS. */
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
        webView.setLongClickable(false);
        webView.setHapticFeedbackEnabled(false);

        final BridgeWebViewClient capClient = bridge.getWebViewClient();
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                String url = request.getUrl() == null ? "" : request.getUrl().toString();
                // The app never navigates away inside the WebView.
                if (url.startsWith("https://localhost") || url.startsWith("file:///android_asset/")) {
                    return capClient.shouldOverrideUrlLoading(view, request);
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
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                super.onPageStarted(view, url, favicon);
            }
        });
    }
}
