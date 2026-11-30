import type { Metadata } from 'next'
import Link from 'next/link'
import { ShieldCheck, ShieldOff, ShieldX } from 'lucide-react'
import { getPublicCertificate } from '@/lib/certificates/service'
import { renderCertificateSvg } from '@/lib/certificates/render'
import { formatIssueDate } from '@/lib/certificates/service'
import type { CertificateType } from '@/lib/certificates/types'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Certificate Verification — Professional Funded Trader',
  robots: { index: false },
}

/** CSS-only planet, orbits and starfield. No images, no canvas, no layout impact. */
function CosmicScene() {
  const planet = {
    left: '-22%',
    bottom: '-38%',
    width: 'min(1100px, 120vw)',
    aspectRatio: '1',
    borderRadius: '50%',
    background: 'radial-gradient(circle, #07101E 0 58%, #0E2138 68%, #2A6394 76%, #7FC4F5 79%, transparent 82%)',
    boxShadow: '0 0 220px 60px rgba(70,140,220,.20)',
  } as const

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{ background: 'linear-gradient(180deg,#05080F 0%,#071021 45%,#04070E 100%)' }}
    >
      <div className="cosmic-stars absolute inset-0 opacity-50" />
      <div className="absolute" style={planet} />
      <div className="absolute" style={{ ...planet, filter: 'blur(28px)', opacity: 0.45, boxShadow: 'none' }} />
      <div
        className="absolute"
        style={{ left: '-10%', top: '38%', width: '130%', height: '26%', border: '1px solid rgba(120,170,230,.10)', borderRadius: '50%', transform: 'rotate(-18deg)' }}
      />
      <div
        className="absolute"
        style={{ left: '-4%', top: '52%', width: '120%', height: '18%', border: '1px solid rgba(120,170,230,.10)', borderRadius: '50%', transform: 'rotate(12deg)' }}
      />
      <div
        className="absolute"
        style={{ left: '18%', top: '8%', width: '90%', height: '42%', border: '1px solid rgba(120,170,230,.08)', borderRadius: '50%', transform: 'rotate(-18deg)' }}
      />
      <div
        className="absolute inset-0 opacity-50"
        style={{
          backgroundImage:
            'radial-gradient(1px 1px at 18% 22%, #fff, transparent), radial-gradient(1px 1px at 78% 16%, #fff, transparent), radial-gradient(1px 1px at 64% 78%, #fff, transparent)',
        }}
      />
    </div>
  )
}

export default async function VerifyPage({ params }: { params: Promise<{ publicId: string }> }) {
  const { publicId } = await params
  const cert = await getPublicCertificate(publicId)

  if (!cert) {
    return (
      <Shell>
        <StatusPill icon={<ShieldX className="size-4" />} tone="neutral" label="Certificate not found" />
        <h1 className="mt-5 text-xl font-semibold text-white">We could not verify this certificate</h1>
        <p className="mt-2 max-w-sm text-sm text-slate-400">
          The certificate <span className="font-mono text-slate-300">{publicId}</span> does not exist. Check the ID and
          try again.
        </p>
      </Shell>
    )
  }

  if (cert.status === 'REVOKED') {
    return (
      <Shell>
        <StatusPill icon={<ShieldOff className="size-4" />} tone="error" label="Revoked" />
        <h1 className="mt-5 text-xl font-semibold text-white">This certificate has been revoked</h1>
        <p className="mt-2 max-w-md text-sm text-slate-400">
          {cert.revokeReason ?? 'This certificate is no longer valid and should not be considered proof of achievement.'}
        </p>
        <p className="mt-4 font-mono text-xs text-slate-500">{publicId}</p>
      </Shell>
    )
  }

  const svg = await renderCertificateSvg({
    publicId: cert.publicId,
    type: cert.type as CertificateType,
    displayName: cert.displayName,
    accountLabel: cert.accountLabel,
    amountLabel: cert.amountLabel,
    achievedAt: formatIssueDate(new Date(cert.achievedAt)),
    status: 'VERIFIED',
  })

  return (
    <Shell wide>
      <div className="mb-5 flex flex-col items-center gap-5">
        <StatusPill icon={<ShieldCheck className="size-4" />} tone="success" label="Officially verified" />
        <p className="text-center text-sm text-slate-400">
          {cert.label} · <span className="font-mono text-slate-300">{cert.displayName}</span>
        </p>
      </div>
      <div
        className="mx-auto w-full max-w-[780px] rounded-[22px] p-1"
        style={{ background: 'radial-gradient(closest-side, rgba(59,130,246,.18), transparent 70%)' }}
      >
        <div className="certificate-svg mx-auto w-full max-w-[760px] overflow-hidden rounded-[14px] shadow-[0_40px_120px_-40px_rgba(0,0,0,0.9)] ring-1 ring-white/10">
          <div dangerouslySetInnerHTML={{ __html: svg }} />
        </div>
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-x-8 gap-y-2 text-xs text-slate-500">
        <span>
          Issued <span className="font-mono text-slate-400">{formatIssueDate(new Date(cert.achievedAt))}</span>
        </span>
        {cert.amountLabel ? (
          <span>
            Amount <span className="font-mono text-slate-400">{cert.amountLabel}</span>
          </span>
        ) : null}
        <span>
          Certificate ID <span className="font-mono text-slate-400">{cert.publicId}</span>
        </span>
      </div>
      <Link
        href="/"
        className="mt-8 inline-flex h-12 w-full max-w-[420px] items-center justify-center gap-2 rounded-xl bg-emerald-500 px-6 text-sm font-semibold text-emerald-950 shadow-[0_0_40px_-12px_rgba(16,185,129,.8)] transition hover:bg-emerald-400"
      >
        Want to achieve the same? Create Your Account
      </Link>
    </Shell>
  )
}

function Shell({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden px-4 py-12 text-foreground">
      <CosmicScene />
      <div className={wide ? 'relative z-10 flex w-full flex-col items-center' : 'relative z-10 flex w-full max-w-md flex-col items-center rounded-2xl border border-white/10 bg-card/80 p-8 text-center backdrop-blur-md'}>
        <div className="mb-6 flex items-center justify-center gap-2.5">
          <span className="flex h-8 items-center rounded-md bg-linear-to-br from-primary to-highlight p-px">
            <span className="flex h-full items-center rounded-[5px] bg-background px-2 font-mono text-xs font-bold tracking-widest text-white">PFT</span>
          </span>
          <span className="text-xs font-semibold uppercase tracking-[0.25em] text-slate-500">Professional Funded Trader</span>
        </div>
        {children}
      </div>
    </main>
  )
}

function StatusPill({ icon, label, tone }: { icon: React.ReactNode; label: string; tone: 'success' | 'error' | 'neutral' }) {
  const color = tone === 'success' ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300' : tone === 'error' ? 'border-red-500/40 bg-red-500/10 text-red-300' : 'border-slate-600/40 bg-slate-700/20 text-slate-400'
  return (
    <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] ${color}`}>
      {icon}
      {label}
    </span>
  )
}
