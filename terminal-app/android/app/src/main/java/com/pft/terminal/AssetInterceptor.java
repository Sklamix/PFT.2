package com.pft.terminal;

import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;

import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeWebViewClient;

import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Serves the PFT Terminal UI (HTML/JS/CSS/assets) from {@code android_asset/www}
 * while keeping the document URL on {@code https://professionalfundedtrader.com}.
 *
 * Because the main-frame URL stays on the prod origin, the {@code pft_trader_session}
 * httpOnly cookie (SameSite=Lax) is treated as same-origin and is sent with every
 * {@code /api/*} request — those requests are deliberately NOT intercepted and go
 * straight to the network.
 *
 * The bundled UI is a Next.js static export ({@code output: 'export'},
 * {@code trailingSlash: false}): route {@code /m} → {@code www/m.html},
 * {@code /m/chart} → {@code www/m/chart.html}, {@code /m/chart/EURUSD} →
 * {@code www/m/chart/EURUSD.html}. This client tries the exact path first, then
 * {@code path + ".html"}, then {@code path + "/index.html"}.
 *
 * Requests that cannot be served from the bundled assets fall through to the
 * network via {@link BridgeWebViewClient#shouldInterceptRequest}.
 */
public class AssetInterceptor extends BridgeWebViewClient {

    private static final String ORIGIN = "https://professionalfundedtrader.com";

    public AssetInterceptor(Bridge bridge) {
        super(bridge);
    }

    @Override
    public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        String url = request.getUrl().toString();

        // Trading API and anything else stays on the network so the session cookie
        // (same-origin to the prod URL) is sent with every request.
        if (url.startsWith(ORIGIN + "/api/")) {
            return null;
        }

        // UI assets (HTML/JS/CSS/images) are bundled in the APK.
        if (url.startsWith(ORIGIN + "/") || url.equals(ORIGIN)) {
            String rawPath = url.equals(ORIGIN) ? "/" : url.substring(ORIGIN.length());
            String path = stripQueryAndFragment(rawPath);
            boolean rsc = isRscRequest(request, rawPath);
            for (String assetPath : assetCandidates(path, rsc)) {
                InputStream data = tryOpen(view, assetPath);
                if (data != null) {
                    String mime = rsc ? "text/x-component" : guessMime(assetPath);
                    return new WebResourceResponse(mime, "UTF-8", data);
                }
            }
            // Asset not bundled: fall through to the network.
        }

        return super.shouldInterceptRequest(view, request);
    }

    private static InputStream tryOpen(WebView view, String assetPath) {
        try {
            return view.getContext().getAssets().open(assetPath);
        } catch (IOException ignored) {
            return null;
        }
    }

    /**
     * App Router client navigation sends `RSC: 1` with a `_rsc` cache key.
     * `output: 'export'` stores that variant as `<route>.txt`; serving the HTML
     * document instead makes the Next client router throw and the app shows its
     * error boundary (e.g. tapping the Chart tab).
     */
    private static boolean isRscRequest(WebResourceRequest request, String rawPath) {
        String header = request.getRequestHeaders().get("RSC");
        return "1".equals(header) || rawPath.contains("_rsc=");
    }

    /** Build the ordered list of asset paths to try for a URL path. */
    private static List<String> assetCandidates(String path, boolean rsc) {
        List<String> candidates = new ArrayList<>();
        // Normalize: drop trailing slash; empty → root.
        String p = path;
        if (p.isEmpty()) p = "/";
        if (p.endsWith("/") && p.length() > 1) p = p.substring(0, p.length() - 1);
        String noSlash = p.startsWith("/") ? p.substring(1) : p;

        // `cap sync` always writes the current web bundle into assets/public.
        // Prefer it so a rebuilt APK never serves a stale hand-copied `assets/www`
        // tree. `www` is kept only as a fallback for older Capacitor layouts.
        if (noSlash.isEmpty()) {
            candidates.add("public/index.html");
            candidates.add("public/m.html");
            candidates.add("public/m/index.html");
            candidates.add("www/index.html");
            candidates.add("www/m.html");
            candidates.add("www/m/index.html");
            return candidates;
        }

        // Next.js emits chunk URLs with percent-encoded dynamic segments, e.g.
        // `/_next/static/chunks/app/m/chart/%5Bsymbol%5D/page-*.js`, while the
        // exported file lives in a literal `[symbol]` directory. Try both forms.
        String decoded = decode(noSlash);
        String suffix = rsc ? ".txt" : ".html";
        // 1. exact file (e.g. _next/static/..., icons/..., m.txt, manifest)
        candidates.add("public/" + decoded);
        if (!decoded.equals(noSlash)) candidates.add("public/" + noSlash);
        // 2. trailing-slash directory index
        candidates.add("public/" + decoded + "/index.html");
        // 3. `trailingSlash:false` emits `<route>.html` and `<route>.txt` (RSC).
        candidates.add("public/" + decoded + suffix);
        if (!decoded.equals(noSlash)) candidates.add("public/" + noSlash + suffix);
        // Fallback for legacy hand-copied assets.
        candidates.add("www/" + decoded);
        if (!decoded.equals(noSlash)) candidates.add("www/" + noSlash);
        candidates.add("www/" + decoded + "/index.html");
        candidates.add("www/" + decoded + suffix);
        if (!decoded.equals(noSlash)) candidates.add("www/" + noSlash + suffix);
        return candidates;
    }

    /** Decode percent escapes without changing literal '/' separators. */
    private static String decode(String value) {
        return java.net.URLDecoder.decode(value, java.nio.charset.StandardCharsets.UTF_8);
    }

    private static String stripQueryAndFragment(String path) {
        int q = path.indexOf('?');
        if (q >= 0) path = path.substring(0, q);
        int h = path.indexOf('#');
        if (h >= 0) path = path.substring(0, h);
        return path;
    }

    private static String guessMime(String path) {
        String lower = path.toLowerCase(Locale.ROOT);
        if (lower.endsWith(".html")) return "text/html";
        if (lower.endsWith(".htm")) return "text/html";
        if (lower.endsWith(".js")) return "application/javascript";
        if (lower.endsWith(".mjs")) return "application/javascript";
        if (lower.endsWith(".css")) return "text/css";
        if (lower.endsWith(".json")) return "application/json";
        if (lower.endsWith(".txt")) return "text/plain";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
        if (lower.endsWith(".gif")) return "image/gif";
        if (lower.endsWith(".svg")) return "image/svg+xml";
        if (lower.endsWith(".ico")) return "image/x-icon";
        if (lower.endsWith(".webmanifest")) return "application/manifest+json";
        if (lower.endsWith(".woff")) return "font/woff";
        if (lower.endsWith(".woff2")) return "font/woff2";
        if (lower.endsWith(".ttf")) return "font/ttf";
        if (lower.endsWith(".eot")) return "application/vnd.ms-fontobject";
        if (lower.endsWith(".mp4")) return "video/mp4";
        if (lower.endsWith(".webp")) return "image/webp";
        return "application/octet-stream";
    }
}
