package com.aho.driver;

import com.getcapacitor.BridgeActivity;
import android.os.Bundle;
import android.view.View;
import android.webkit.JavascriptInterface;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // Keep map pinch gestures; remove browser-like overscroll and scroll chrome.
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().setOverScrollMode(View.OVER_SCROLL_NEVER);
            getBridge().getWebView().setVerticalScrollBarEnabled(false);
            getBridge().getWebView().setHorizontalScrollBarEnabled(false);
            // Lets the web app skip push registration when google-services.json is
            // missing — registering without Firebase crashes the whole app.
            getBridge().getWebView().addJavascriptInterface(new AhoNativeBridge(), "AhoNative");
        }
    }

    private class AhoNativeBridge {
        @JavascriptInterface
        public boolean hasFirebase() {
            return getResources().getIdentifier("google_app_id", "string", getPackageName()) != 0;
        }
    }
}
