'use client'

import { useRef, useState } from 'react'
import { Ban, XCircle } from 'lucide-react'

import { Sheet, SheetContent, SheetOverlay } from '@/components/ui/sheet'
import { MOBILE_COPY } from '@/lib/mobile/copy'
import { hapticImpact } from '@/lib/mobile/haptics'
import { useMobileToast } from '@/lib/mobile/useMobileToast'
import { useTerminalBook } from '@/lib/stores/useTerminalBook'

type GroupAction = 'close' | 'cancel'

function newIdempotencyKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export function GroupOperationsSheet({
  open,
  onOpenChange,
  positionCount,
  pendingCount,
  disabled,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  positionCount: number
  pendingCount: number
  disabled: boolean
}) {
  const closeAll = useTerminalBook((state) => state.closeAll)
  const cancelAll = useTerminalBook((state) => state.cancelAll)
  const showToast = useMobileToast((state) => state.show)
  const [confirm, setConfirm] = useState<GroupAction | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const inFlight = useRef(false)
  const idempotencyKey = useRef<string | null>(null)

  function changeOpen(next: boolean) {
    if (busy) return
    if (next) {
      // Generated once per opening and reused for every retry of that intent.
      idempotencyKey.current = newIdempotencyKey()
    } else {
      idempotencyKey.current = null
      setConfirm(null)
      setError(null)
    }
    onOpenChange(next)
  }

  async function execute() {
    if (!confirm || inFlight.current || disabled) return
    inFlight.current = true
    setBusy(true)
    setError(null)
    try {
      if (confirm === 'close') {
        const result = await closeAll(idempotencyKey.current ?? undefined)
        if (!result.ok) {
          // PARTIAL/FAILED carry remainingOpen and reasons: never hide them.
          setError(result.error)
          return
        }
        hapticImpact('light')
        showToast(MOBILE_COPY.trade.closedAll(result.closed))
      } else {
        const result = await cancelAll()
        if (!result.ok) {
          setError(result.error)
          return
        }
        hapticImpact('light')
        showToast(MOBILE_COPY.trade.cancelledAll(result.cancelled))
      }
      setConfirm(null)
      changeOpen(false)
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }

  return (
    <Sheet open={open} onOpenChange={changeOpen}>
      <SheetOverlay className="bg-[#02040a]/75 backdrop-blur-sm" />
      <SheetContent side="bottom" className="rounded-t-[22px] border-t border-[#223052] bg-[#0b1122] text-foreground">
        <div aria-hidden className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-[#223052]" />
        <h2 className="m-eyebrow px-4 pb-3 pt-4">{MOBILE_COPY.trade.groupOperations}</h2>
        {confirm ? (
          <div className="space-y-3 px-4 pb-[calc(16px+env(safe-area-inset-bottom))]">
            <p className="text-sm text-[#e7edff]">
              {confirm === 'close'
                ? MOBILE_COPY.trade.confirmCloseAll(positionCount)
                : MOBILE_COPY.trade.confirmCancelAll(pendingCount)}
            </p>
            {error && <p role="alert" className="whitespace-pre-wrap text-xs text-[#fb7185]">{error}</p>}
            <div className="flex gap-2">
              <button type="button" disabled={busy} onClick={() => setConfirm(null)} className="min-h-12 flex-1 rounded-[10px] border border-[#223052] text-sm">
                {MOBILE_COPY.trade.cancel}
              </button>
              <button
                type="button"
                disabled={busy || disabled}
                onClick={() => void execute()}
                className="min-h-12 flex-1 rounded-[10px] bg-[#e11d48] text-sm font-semibold text-background disabled:opacity-40"
              >
                {MOBILE_COPY.trade.close}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2 px-4 pb-[calc(16px+env(safe-area-inset-bottom))]">
            <button
              type="button"
              disabled={disabled || positionCount === 0}
              onClick={() => { setError(null); setConfirm('close') }}
              className="flex min-h-12 w-full items-center gap-3 rounded-[11px] border border-[#fb7185]/40 px-3 text-sm text-[#fb7185] disabled:opacity-40"
            >
              <XCircle aria-hidden className="h-4 w-4" />
              {MOBILE_COPY.trade.closeAll(positionCount)}
            </button>
            <button
              type="button"
              disabled={disabled || pendingCount === 0}
              onClick={() => { setError(null); setConfirm('cancel') }}
              className="flex min-h-12 w-full items-center gap-3 rounded-[11px] border border-[#223052] px-3 text-sm text-[#e7edff] disabled:opacity-40"
            >
              <Ban aria-hidden className="h-4 w-4 text-[#7fb0ff]" />
              {MOBILE_COPY.trade.cancelAll(pendingCount)}
            </button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}
