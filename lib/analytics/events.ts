/**
 * Canonical list of first-party marketing events.
 *
 * Shared by the browser helper (`lib/analytics/track.ts`) and the ingest route
 * (`app/api/events/route.ts`) so the allowlist cannot drift between the two.
 * Adding an event means adding it here first — the route rejects anything else.
 */
export const ANALYTICS_EVENTS = [
  'hero_cta_click',
  'hero_login_click',
  'planet_focus',
  'planet_marker_open',
  'advantage_card_cta',
  'calculator_checkout_open',
  'proof_verify_click',
  'pricing_section_view',
  'account_tier_select',
  'evaluation_type_select',
  'how_it_works_view',
  'faq_open',
  'sticky_cta_click',
  'final_cta_click',
  'checkout_step_view',
  'checkout_submit_failed',
  'terminal_page_view',
  'terminal_teaser_click',
  'terminal_install_click',
  'terminal_install_dismissed',
  'terminal_open_cta_click',
  'terminal_download_open',
  'terminal_download_android',
  'terminal_download_native',
  'terminal_download_ios',
  'faq_contact_support',
  'nav_products_open',
  'nav_product_click',
] as const

export type AnalyticsEventName = (typeof ANALYTICS_EVENTS)[number]

export type AnalyticsProps = Record<string, string | number | boolean>

export function isAnalyticsEventName(value: unknown): value is AnalyticsEventName {
  return typeof value === 'string' && (ANALYTICS_EVENTS as readonly string[]).includes(value)
}
