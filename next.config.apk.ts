/** @type {import('next').NextConfig} */
const nextConfig = {
  // Static export for the Capacitor WebView bundle. All mobile pages are
  // client-side (no cookies()/headers()/getServerSideProps), so they export
  // cleanly. /api/* requests are intentionally NOT exported — they go straight
  // to the network from the WebView so the httpOnly trader cookie stays
  // same-origin to https://pft-app-prod.vercel.app.
  output: 'export',
  images: { unoptimized: true },
  // Own build directory so the main site build (.next) is untouched.
  distDir: '.next-apk',
  typescript: { ignoreBuildErrors: false },
  trailingSlash: false,
}

export default nextConfig
