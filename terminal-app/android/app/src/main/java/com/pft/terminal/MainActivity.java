package com.pft.terminal;

import android.os.Bundle;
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
}
