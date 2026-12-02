import type { MetadataRoute } from 'next'

export const dynamic = 'force-static'

/**
 * Installability is scoped to the mobile terminal on purpose: the marketing
 * site and the authenticated dashboard must not become an installable app.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'PFT Terminal',
    short_name: 'Terminal',
    description: 'The PFT trading terminal: quotes, chart, risk guards and payout clock on your phone.',
    id: '/m',
    start_url: '/m',
    scope: '/m',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#070b16',
    theme_color: '#070b16',
    icons: [
      { src: '/icons/terminal-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/terminal-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/terminal-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
