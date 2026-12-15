import { appUrl } from '@/lib/app-url'

/**
 * Structured data for the three product presentation pages.
 *
 * Prices are deliberately absent: they live in the database and may change
 * without a deploy, while this JSON-LD is emitted at build time. FAQ entries
 * come from the same array the visible accordion renders, so the markup can
 * never drift from the page copy.
 */
export function ProductSeoJsonLd({
  slug,
  name,
  description,
  image,
  faqs,
}: {
  slug: string
  name: string
  description: string
  image: string
  faqs: readonly { q: string; a: string }[]
}) {
  const url = `${appUrl()}/challenges/${slug}`
  const json = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Product',
        '@id': `${url}#product`,
        name,
        description,
        url,
        image: `${appUrl()}${image}`,
        brand: { '@type': 'Brand', name: 'Professional Funded Trader' },
        category: 'Simulated trading evaluation',
      },
      {
        '@type': 'FAQPage',
        '@id': `${url}#faq`,
        mainEntity: faqs.map((faq) => ({
          '@type': 'Question',
          name: faq.q,
          acceptedAnswer: { '@type': 'Answer', text: faq.a },
        })),
      },
    ],
  }

  return (
    <script
      type="application/ld+json"
      // Escape "<" so copy can never close the script tag early.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(json).replace(/</g, '\\u003c') }}
    />
  )
}
