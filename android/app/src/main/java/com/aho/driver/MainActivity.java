package com.aho.driver;

import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;
import com.getcapacitor.PluginHandle;
import ee.forgr.capacitor.social.login.SocialLoginPlugin;
import android.net.Uri;
import android.os.Bundle;
import android.content.Intent;
import android.provider.Settings;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;

public class MainActivity extends BridgeActivity {
    private static final String APP_URL = "https://server-driver.aho-server.online";

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Bridge bridge = getBridge();
        if (bridge != null && bridge.getWebView() != null) {
            WebView wv = bridge.getWebView();
            // Keep map pinch gestures; remove browser-like overscroll and scroll chrome.
            wv.setOverScrollMode(View.OVER_SCROLL_NEVER);
            wv.setVerticalScrollBarEnabled(false);
            wv.setHorizontalScrollBarEnabled(false);
            wv.addJavascriptInterface(new AhoNativeBridge(), "AhoNative");
            bridge.setWebViewClient(new AhoWebViewClient(bridge));
        }
    }

    /**
     * Sign in with Apple on Android returns through /api/auth/apple/callback as
     * aho-driver://apple-login?... — hand it to the sign-in plugin only, so the
     * one-time tokens never reach the in-app deep-link router.
     */
    @Override
    protected void onNewIntent(Intent intent) {
        if (isAppleLoginCallback(intent)) {
            setIntent(intent);
            Bridge bridge = getBridge();
            PluginHandle handle = bridge != null ? bridge.getPlugin("SocialLogin") : null;
            if (handle != null && handle.getInstance() instanceof SocialLoginPlugin) {
                ((SocialLoginPlugin) handle.getInstance()).handleAppleLoginIntent(intent);
            }
            return;
        }
        super.onNewIntent(intent);
    }

    private static boolean isAppleLoginCallback(Intent intent) {
        if (intent == null || !Intent.ACTION_VIEW.equals(intent.getAction())) return false;
        Uri data = intent.getData();
        return data != null && "aho-driver".equals(data.getScheme()) && "apple-login".equals(data.getHost());
    }

    /** Our own pages never open an external browser; offline shows a branded local screen. */
    private class AhoWebViewClient extends BridgeWebViewClient {
        AhoWebViewClient(Bridge bridge) { super(bridge); }

        private boolean isOurHost(Uri url) {
            String host = url.getHost();
            if (host == null) return false;
            host = host.toLowerCase();
            // Exact official hosts only: a wildcard would let any look-alike subdomain open inside the app.
            return host.equals("server-driver.aho-server.online")
                || host.equals("challenges.cloudflare.com");
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            String scheme = url.getScheme();
            if (("https".equals(scheme) || "http".equals(scheme)) && isOurHost(url)) {
                return false; // stay inside the app
            }
            return super.shouldOverrideUrlLoading(view, request);
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            super.onReceivedError(view, request, error);
            if (request.isForMainFrame()) showOffline(view);
        }
    }

    private void showOffline(WebView view) {
        try {
            InputStream in = getAssets().open("aho-offline.html");
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            in.close();
            view.loadDataWithBaseURL(null, out.toString("UTF-8"), "text/html", "UTF-8", null);
        } catch (Exception e) {
            view.loadData("<html><body style='background:#fff'></body></html>", "text/html", "UTF-8");
        }
    }

    private class AhoNativeBridge {
        @JavascriptInterface
        public boolean hasFirebase() {
            return getResources().getIdentifier("google_app_id", "string", getPackageName()) != 0;
        }

        @JavascriptInterface
        public void retry() {
            runOnUiThread(() -> {
                WebView wv = getBridge() != null ? getBridge().getWebView() : null;
                if (wv != null) wv.loadUrl(APP_URL);
            });
        }

        /** Opens the system battery-optimization list (no special permission needed). */
        @JavascriptInterface
        public void openBatterySettings() {
            runOnUiThread(() -> {
                try {
                    startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS));
                } catch (Exception e) {
                    Intent details = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                    details.setData(Uri.parse("package:" + getPackageName()));
                    startActivity(details);
                }
            });
        }
    }
}
