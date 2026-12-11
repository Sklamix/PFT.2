import type { MetadataRoute } from 'next'

import { appUrl } from '@/lib/app-url'

/**
 * Public surface only. `/dashboard`, `/profile` and `/api` are excluded here for the same
 * reason `robots.ts` disallows them, and the legal pages are listed with the caveat that
 * they still carry `noindex` until counsel signs them off — a sitemap entry does not
 * override a page-level robots directive, so nothing unpublished gets indexed by accident.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = appUrl().replace(/\/$/, '')
  const lastModified = new Date()

  return [
    { url: `${base}/`, lastModified, changeFrequency: 'weekly', priority: 1 },
    { url: `${base}/rules`, lastModified, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${base}/compare`, lastModified, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${base}/challenges`, lastModified, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${base}/challenges/one-step`, lastModified, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${base}/challenges/two-step`, lastModified, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${base}/challenges/frozen-backup`, lastModified, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${base}/help`, lastModified, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${base}/terminal`, lastModified, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${base}/login`, lastModified, changeFrequency: 'yearly', priority: 0.4 },
    { url: `${base}/legal/terms`, lastModified, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${base}/legal/privacy`, lastModified, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${base}/legal/risk-disclosure`, lastModified, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${base}/legal/aml-kyc`, lastModified, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${base}/legal/refund-policy`, lastModified, changeFrequency: 'yearly', priority: 0.3 },
  ]
}
