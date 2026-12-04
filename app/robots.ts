import type { MetadataRoute } from 'next'

/**
 * Public crawl policy.
 *
 * `/admin` is disallowed here and additionally carries an `X-Robots-Tag:
 * noindex` header (see next.config.mjs), because robots.txt only asks — a
 * crawler that ignores it still gets told not to index the response.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/admin', '/admin/', '/api/', '/staff', '/staff/', '/dashboard', '/dashboard/', '/profile/'],
      },
    ],
  }
}
