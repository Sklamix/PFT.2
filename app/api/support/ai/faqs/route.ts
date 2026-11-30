import { NextResponse } from 'next/server'
import { FAQ_ENTRIES } from '@/lib/ai/faq'
import { isSupportCategory } from '@/lib/support/types'

// Filtering depends on the query string, so this handler must run per request.
export const dynamic = 'force-dynamic'

const CACHE = { 'Cache-Control': 'public, max-age=300, stale-while-revalidate=600' } as const

/**
 * Public FAQ catalogue for the landing widget. Entries are the reviewed ones
 * from `faq-data.ts`; every answer is attached to rulebook anchors. Prices are
 * deliberately absent — they are loaded live by the chat pipeline.
 */
export async function GET(request: Request) {
  const url = new URL(request.url)
  const category = url.searchParams.get('category')?.trim().toUpperCase()
  if (category && !isSupportCategory(category)) {
    return NextResponse.json({ error: 'Unsupported category.' }, { status: 400 })
  }
  const query = url.searchParams.get('q')?.trim().toLowerCase() ?? ''
  const locale = url.searchParams.get('locale') === 'en' ? 'en' : 'uk'

  const items = FAQ_ENTRIES.filter((entry) => {
    if (category && entry.category !== category) return false
    if (!query) return true
    return [entry.intent, ...entry.asks, ...entry.keys ?? []]
      .join(' ')
      .toLowerCase()
      .includes(query)
  }).map((entry) => ({
    id: entry.id,
    category: entry.category,
    question: entry.asks[0] ?? entry.intent,
    intent: entry.intent,
    answer: entry.answer?.[locale] ?? entry.answer?.uk ?? null,
    cites: entry.cites,
  }))

  return NextResponse.json({ items, total: items.length }, { headers: CACHE })
}
