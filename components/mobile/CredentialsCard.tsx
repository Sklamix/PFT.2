'use client'

import { Copy } from 'lucide-react'

import { MOBILE_COPY } from '@/lib/mobile/copy'
import { hapticSelection } from '@/lib/mobile/haptics'
import { useRememberedLogin } from '@/lib/mobile/useRememberedLogin'
import { useMobileToast } from '@/lib/mobile/useMobileToast'
import type { AccountView } from '@/lib/trading/types'

function Row({ label, value, onCopy }: { label: string; value: string; onCopy: () => void }) {
  return (
    <div className="flex min-h-[54px] items-center gap-2 border-b border-[#223052]/60 py-2 last:border-0">
      <div className="min-w-0 flex-1">
        <p className="m-eyebrow">{label}</p>
        <p className="m-num mt-1 truncate text-[13px] font-semibold text-[#e7edff]">{value}</p>
      </div>
      <button
        type="button"
        aria-label={`Copy ${label}`}
        onClick={onCopy}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-[#223052] bg-[#02040a]/40 text-[#8fa3c4]"
      >
        <Copy aria-hidden className="h-3.5 w-3.5" />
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
    <section className="m-panel px-4">
      <h2 className="m-eyebrow py-3.5">{MOBILE_COPY.more.credentials}</h2>
      <Row label={MOBILE_COPY.more.accountId} value={account?.displayId ?? '—'} onCopy={() => void copy(MOBILE_COPY.more.accountId, account?.displayId ?? '')} />
      <Row label={MOBILE_COPY.more.accountLogin} value={login || '—'} onCopy={() => void copy(MOBILE_COPY.more.accountLogin, login)} />
      <Row label={MOBILE_COPY.more.server} value={server || '—'} onCopy={() => void copy(MOBILE_COPY.more.server, server)} />
      <Row
        label={MOBILE_COPY.more.platform}
        value={account?.isDemo ? 'PFT Terminal · Demo (simulated)' : 'PFT Terminal'}
        onCopy={() => void copy(MOBILE_COPY.more.platform, account?.isDemo ? 'PFT Terminal · Demo' : 'PFT Terminal')}
      />
      <Row label={MOBILE_COPY.more.leverage} value={`1:${account?.leverage ?? 100}`} onCopy={() => void copy(MOBILE_COPY.more.leverage, `1:${account?.leverage ?? 100}`)} />
    </section>
  )
}
