import type { MetadataRoute } from 'next'

/**
 * Public crawl policy.
 *
 * Admin and staff paths are not listed on purpose: they no longer exist on this
 * host, and they answer 404 rather than a login redirect (see proxy.ts). Listing
 * them would advertise a surface that is intentionally absent here. The desk
 * itself still carries `X-Robots-Tag: noindex` on its own host.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/api/', '/dashboard', '/dashboard/', '/profile/'],
      },
    ],
  }
}
