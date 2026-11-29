'use client'

import { Copy } from 'lucide-react'

import { MOBILE_COPY } from '@/lib/mobile/copy'
import { hapticSelection } from '@/lib/mobile/haptics'
import { useRememberedLogin } from '@/lib/mobile/useRememberedLogin'
import { useMobileToast } from '@/lib/mobile/useMobileToast'
import type { AccountView } from '@/lib/trading/types'

function Row({ label, value, onCopy }: { label: string; value: string; onCopy: () => void }) {
  return (
    <div className="flex min-h-12 items-center gap-2 border-b border-border py-2 last:border-0">
      <div className="min-w-0 flex-1">
        <p className="text-[11px] text-muted-foreground">{label}</p>
        <p className="truncate font-mono text-sm tabular-nums">{value}</p>
      </div>
      <button
        type="button"
        aria-label={`Copy ${label}`}
        onClick={onCopy}
        className="flex h-12 w-12 shrink-0 items-center justify-center text-muted-foreground"
      >
        <Copy aria-hidden className="h-4 w-4" />
      </button>
    </div>
  )
}

export function CredentialsCard({ account }: { account: AccountView | null }) {
  const { login, server } = useRememberedLogin()
  const showToast = useMobileToast((state) => state.show)

  async function copy(label: string, value: string) {
    hapticSelection()
    try {
      await navigator.clipboard.writeText(value)
      showToast(`${label} ${MOBILE_COPY.more.copied}`)
    } catch {
      // Clipboard may be denied; the value stays visible on screen.
    }
  }

  return (
    <section className="rounded-[14px] border border-border bg-card px-4">
      <h2 className="py-3 text-sm font-semibold">{MOBILE_COPY.more.credentials}</h2>
      <Row label={MOBILE_COPY.more.accountId} value={account?.displayId ?? '—'} onCopy={() => void copy(MOBILE_COPY.more.accountId, account?.displayId ?? '')} />
      <Row label={MOBILE_COPY.more.accountLogin} value={login || '—'} onCopy={() => void copy(MOBILE_COPY.more.accountLogin, login)} />
      <Row label={MOBILE_COPY.more.server} value={server || '—'} onCopy={() => void copy(MOBILE_COPY.more.server, server)} />
      <Row label={MOBILE_COPY.more.platform} value="PFT Terminal" onCopy={() => void copy(MOBILE_COPY.more.platform, 'PFT Terminal')} />
      <Row label={MOBILE_COPY.more.leverage} value={`1:${account?.leverage ?? 100}`} onCopy={() => void copy(MOBILE_COPY.more.leverage, `1:${account?.leverage ?? 100}`)} />
    </section>
  )
}
