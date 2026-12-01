'use client'

import { Sheet, SheetContent, SheetOverlay } from '@/components/ui/sheet'
import { MOBILE_COPY } from '@/lib/mobile/copy'
import { useTerminalBook } from '@/lib/stores/useTerminalBook'

/** Two numeric fields editing the same protectionDraft the chart already draws. */
export function ProtectionSheet({
  open,
  symbol,
  onOpenChange,
}: {
  open: boolean
  symbol: string
  onOpenChange: (open: boolean) => void
}) {
  const editDraft = useTerminalBook((state) => state.editDraft)
  const updateEditDraft = useTerminalBook((state) => state.updateEditDraft)
  const endProtectionEdit = useTerminalBook((state) => state.endProtectionEdit)
  const sync = useTerminalBook((state) => state.sync)

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetOverlay className="bg-[#02040a]/75 backdrop-blur-sm" />
      <SheetContent side="bottom" className="rounded-t-[22px] border-t border-[#223052] bg-[#0b1122] text-foreground">
        <div aria-hidden className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-[#223052]" />
        <h2 className="m-eyebrow px-4 pb-1 pt-4">{MOBILE_COPY.protection.title}</h2>
        <p className="m-num px-4 text-[11px] text-[#8fa3c4]">{symbol}</p>
        <div className="grid grid-cols-2 gap-3 px-4 py-4">
          {(['stopLoss', 'takeProfit'] as const).map((field) => (
            <label key={field} className="block">
              <span className="m-eyebrow">{field === 'stopLoss' ? MOBILE_COPY.trade.sl : MOBILE_COPY.trade.tp}</span>
              <input
                inputMode="decimal"
                aria-label={field === 'stopLoss' ? MOBILE_COPY.order.stopLoss : MOBILE_COPY.order.takeProfit}
                className="m-num mt-1.5 h-12 w-full rounded-[11px] border border-[#223052] bg-[#02040a]/55 px-3 text-sm tabular-nums text-[#f4f7ff] outline-none focus:border-[#4388ff]"
                value={editDraft?.[field] ?? ''}
                onChange={(event) => updateEditDraft({ [field]: event.target.value.replace(/[^0-9.]/g, '') })}
                placeholder="—"
              />
            </label>
          ))}
        </div>
        <div className="flex gap-2 px-4 pb-[calc(16px+env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={() => {
              void endProtectionEdit({ commit: false })
              onOpenChange(false)
            }}
            className="min-h-12 flex-1 rounded-[10px] border border-[#223052] text-sm"
          >
            {MOBILE_COPY.protection.cancel}
          </button>
          <button
            type="button"
            onClick={() => {
              void endProtectionEdit({ commit: true }).then(sync)
              onOpenChange(false)
            }}
            className="min-h-12 flex-1 rounded-[10px] bg-[#4388ff] text-sm font-semibold text-background"
          >
            {MOBILE_COPY.protection.save}
          </button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
