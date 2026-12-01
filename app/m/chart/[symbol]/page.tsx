import { Suspense } from 'react'

import { ChartScreen } from '@/components/mobile/ChartScreen'

export default async function MobileChartPage({ params }: { params: Promise<{ symbol: string }> }) {
  const { symbol } = await params
  return (
    <Suspense fallback={<div className="min-h-dvh bg-[#070b16]" />}>
      <ChartScreen symbol={decodeURIComponent(symbol)} />
    </Suspense>
  )
}
