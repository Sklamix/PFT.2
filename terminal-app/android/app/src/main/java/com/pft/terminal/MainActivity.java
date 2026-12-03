package com.pft.terminal;

import android.os.Bundle;
import android.webkit.WebView;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;

/**
 * Bootstraps the PFT Terminal Capacitor WebView.
 *
 * {@link AssetInterceptor} is installed as the WebViewClient so the UI (HTML/JS/CSS)
 * is served from {@code android_asset/www} while the document URL stays on the prod
 * origin. This keeps the {@code pft_trader_session} httpOnly cookie same-origin and
 * sent with every {@code /api/*} request, which {@link AssetInterceptor} deliberately
 * does not intercept.
 */
public class MainActivity extends BridgeActivity {

    private static final String START_URL = "https://professionalfundedtrader.com/m";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Must be registered before super.onCreate() builds the bridge.
        registerPlugin(PftUpdaterPlugin.class);
        super.onCreate(savedInstanceState);
        if (bridge != null) {
            // BridgeActivity already created the bridge in its load(); replace its
            // default WebViewClient with our asset interceptor and reload so the
            // first rendered frame comes from the bundled assets.
            android.webkit.WebView webView = bridge.getWebView();
            if (webView != null) {
                webView.setWebViewClient(new AssetInterceptor(bridge));
                webView.loadUrl(START_URL);
            }
        }
    }

    /**
     * Hardware Back is owned by the web layer so the double-Back-to-exit rule can
     * live next to the navigation state.
     *
     * `window.__pftBackPressed()` returns `true` when it consumed the gesture
     * (root screen: first press shows the toast, second press exits). Anything
     * else falls through to normal WebView history, and to closing the app when
     * there is no history left. A missing hook (older bundle, first frame) must
     * never trap the user, so it falls back to the default behaviour.
     */
    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        WebView webView = bridge != null ? bridge.getWebView() : null;
        if (webView == null) {
            super.onBackPressed();
            return;
        }
        webView.evaluateJavascript(
            "(function(){try{return window.__pftBackPressed?String(window.__pftBackPressed()):'none'}catch(e){return 'none'}})()",
            value -> {
                if ("\"true\"".equals(value)) return;
                if (webView.canGoBack()) {
                    webView.goBack();
                } else {
                    finishAffinity();
                }
            });
    }
}
