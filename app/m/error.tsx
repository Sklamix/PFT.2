'use client'

import { MOBILE_COPY } from '@/lib/mobile/copy'

export default function MobileError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background px-6 text-center text-foreground">
      <p className="text-base font-semibold">{MOBILE_COPY.errors.generic}</p>
      <button
        type="button"
        onClick={reset}
        className="min-h-12 rounded-[10px] bg-primary px-6 text-sm font-medium text-background"
      >
        Reload
      </button>
    </div>
  )
}
