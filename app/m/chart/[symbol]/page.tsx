import { Suspense } from 'react'

import { SYMBOL_GROUPS } from '@/lib/constants/symbols'
import { ChartScreen } from '@/components/mobile/ChartScreen'

export function generateStaticParams() {
  return SYMBOL_GROUPS.flatMap((group) =>
    group.symbols.map((symbol) => ({ symbol }))
  )
}

export const dynamicParams = false

export default async function MobileChartPage({ params }: { params: Promise<{ symbol: string }> }) {
  const { symbol } = await params
  return (
    <Suspense fallback={<div className="min-h-dvh bg-[#070b16]" />}>
      <ChartScreen symbol={decodeURIComponent(symbol)} />
    </Suspense>
  )
}
