'use client'

import { CheckCircle2, Settings, ShieldAlert } from 'lucide-react'

import { Sheet, SheetContent } from '@/components/ui/sheet'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  granted: boolean | null
  onOpenSettings: () => void | Promise<void>
  onRecheck: () => Promise<boolean>
  onInstall: () => void
}

/**
 * Client-facing explanation for Android's "install unknown apps" gate.
 *
 * Android refuses to install an APK that was downloaded outside Google Play
 * until the trader flips a per-app switch in system settings. Without this
 * screen the update just fails with a raw code, so the steps are spelled out
 * and the grant is re-read when the app comes back to the foreground.
 */
export function UpdatePermissionSheet({ open, onOpenChange, granted, onOpenSettings, onRecheck, onInstall }: Props) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[86dvh] overflow-y-auto overscroll-contain pb-[calc(16px+env(safe-area-inset-bottom))]">
        <div className="px-4">
          <div className="mb-1 flex items-center gap-2">
            {granted ? (
              <CheckCircle2 aria-hidden className="h-5 w-5 text-[#7dd3a8]" />
            ) : (
              <ShieldAlert aria-hidden className="h-5 w-5 text-[#f5a524]" />
            )}
            <h2 className="text-base font-semibold text-[#f4f7ff]">
              {granted ? 'Дозвіл надано' : 'Дозвольте встановлення оновлень'}
            </h2>
          </div>

          {granted ? (
            <>
              <p className="text-xs leading-relaxed text-[#a9bcd8]">
                Android більше не блокує встановлення. Натисніть «Встановити оновлення», щоб відкрити системний
                діалог.
              </p>
              <button
                type="button"
                onClick={onInstall}
                className="mt-4 min-h-12 w-full rounded-[11px] bg-primary text-sm font-semibold text-background"
              >
                Встановити оновлення
              </button>
            </>
          ) : (
            <>
              <p className="text-xs leading-relaxed text-[#a9bcd8]">
                Android забороняє встановлювати APK поза Google Play без вашого дозволу. Це потрібно зробити один
                раз — далі оновлення ставитимуться звичайним підтвердженням.
              </p>

              <ol className="mt-4 space-y-3">
                {[
                  'Натисніть «Відкрити налаштування» нижче.',
                  'Знайдіть пункт «Встановлення невідомих додатків» (Install unknown apps).',
                  'Увімкніть дозвіл для PFT Terminal.',
                  'Поверніться в застосунок — дозвіл визначиться автоматично.',
                ].map((step, index) => (
                  <li key={step} className="flex gap-3">
                    <span className="m-num flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[#4388ff]/50 text-[11px] font-semibold text-[#8fb6ff]">
                      {index + 1}
                    </span>
                    <span className="text-xs leading-relaxed text-[#c7d5ea]">{step}</span>
                  </li>
                ))}
              </ol>

              <button
                type="button"
                onClick={() => void onOpenSettings()}
                className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-[11px] bg-primary text-sm font-semibold text-background"
              >
                <Settings aria-hidden className="h-4 w-4" />
                Відкрити налаштування
              </button>
              <button
                type="button"
                onClick={() => void onRecheck()}
                className="mt-2 min-h-11 w-full rounded-[11px] border border-border text-sm font-medium text-[#a9bcd8]"
              >
                Я вже дозволив — перевірити
              </button>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
