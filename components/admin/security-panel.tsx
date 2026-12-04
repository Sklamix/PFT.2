'use client'

import { FormEvent, useCallback, useEffect, useState } from 'react'

type Status = {
  enabled: boolean
  recoveryCodesLeft: number
  enabledAt: string | null
  required: boolean
}

type Step = 'idle' | 'setup' | 'recovery' | 'disable'

type Enrollment = { secret: string; otpauthUrl: string; qrDataUrl: string }

const inputClass =
  'mt-1 h-9 w-full rounded-md border border-border bg-background px-3 font-mono text-sm tracking-[0.2em] text-foreground'

/**
 * Self-service second-factor management for the signed-in staff member.
 *
 * Enrollment normally happens at login. This panel exists for the two cases the
 * login flow cannot cover: rotating an authenticator, and turning the factor off
 * (which needs a current code, so a stolen session alone cannot do it).
 */
export function SecurityPanel() {
  const [open, setOpen] = useState(false)
  const [status, setStatus] = useState<Status | null>(null)
  const [step, setStep] = useState<Step>('idle')
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null)
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([])
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/auth/totp/status')
      if (!response.ok) return
      setStatus((await response.json()) as Status)
    } catch {
      /* the header control simply shows nothing useful */
    }
  }, [])

  useEffect(() => {
    if (!open) return
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const close = () => {
    setOpen(false)
    setStep('idle')
    setCode('')
    setError(null)
    setNotice(null)
    setEnrollment(null)
    setRecoveryCodes([])
  }

  async function startSetup() {
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const response = await fetch('/api/admin/auth/totp/setup', { method: 'POST' })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Could not start setup')
      setEnrollment(data as Enrollment)
      setStep('setup')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start setup')
    } finally {
      setBusy(false)
    }
  }

  async function submitSetup(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const response = await fetch('/api/admin/auth/totp/activate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Could not confirm the code')
      setRecoveryCodes(data.recoveryCodes ?? [])
      setStep('recovery')
      setCode('')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not confirm the code')
      setCode('')
    } finally {
      setBusy(false)
    }
  }

  async function submitDisable(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const response = await fetch('/api/admin/auth/totp/disable', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Could not turn two-factor off')
      setCode('')
      await load()
      setStep('idle')
      setNotice('Two-factor is off. You will be asked to set it up again at your next sign-in.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not turn two-factor off')
      setCode('')
    } finally {
      setBusy(false)
    }
  }

  async function copyCodes() {
    try {
      await navigator.clipboard.writeText(recoveryCodes.join('\n'))
      setNotice('Recovery codes copied.')
    } catch {
      setError('Copy failed — select the codes manually.')
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true)
          void load()
        }}
        className="rounded-md border border-border px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
        aria-haspopup="dialog"
      >
        Security
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) close()
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Two-factor authentication"
            className="w-full max-w-md rounded-xl border border-border bg-card p-5 shadow-xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold tracking-tight">Two-factor authentication</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  An authenticator app protects this desk even if the password leaks.
                </p>
              </div>
              <button
                type="button"
                onClick={close}
                className="rounded-md border border-border px-2 py-1 text-xs text-muted-foreground hover:text-foreground"
              >
                Close
              </button>
            </div>

            {step === 'idle' && (
              <div className="mt-4">
                <div className="flex items-center justify-between rounded-lg border border-border bg-background px-3 py-2">
                  <span className="text-xs text-muted-foreground">Status</span>
                  <span
                    className={`text-xs font-medium ${status?.enabled ? 'text-highlight' : 'text-destructive'}`}
                  >
                    {status === null ? '…' : status.enabled ? 'On' : 'Off'}
                  </span>
                </div>
                {status?.enabled && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    {status.recoveryCodesLeft} recovery code
                    {status.recoveryCodesLeft === 1 ? '' : 's'} left.
                    {status.enabledAt
                      ? ` Enabled ${new Date(status.enabledAt).toLocaleDateString()}.`
                      : ''}
                  </p>
                )}
                {status && !status.enabled && status.required && (
                  <p className="mt-2 text-xs text-destructive">
                    Two-factor is required on this deployment.
                  </p>
                )}
                {notice && <p className="mt-2 text-xs text-highlight">{notice}</p>}
                {error && <p className="mt-2 text-xs text-destructive">{error}</p>}
                <div className="mt-4 flex flex-wrap gap-2">
                  {!status?.enabled && (
                    <button
                      type="button"
                      onClick={() => void startSetup()}
                      disabled={busy}
                      className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground disabled:opacity-60"
                    >
                      {busy ? 'Starting…' : 'Turn on two-factor'}
                    </button>
                  )}
                  {status?.enabled && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setStep('disable')
                          setError(null)
                          setNotice('Confirm with a current code. You can set up a new authenticator right after.')
                        }}
                        className="rounded-md border border-border px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground"
                      >
                        Replace or turn off
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}

            {step === 'setup' && enrollment && (
              <form onSubmit={submitSetup} className="mt-4">
                <p className="text-xs text-muted-foreground">
                  Scan with Google Authenticator, Authy or 1Password, then enter the code it shows.
                </p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={enrollment.qrDataUrl}
                  alt="Authenticator QR code"
                  width={180}
                  height={180}
                  className="mx-auto mt-3 rounded-lg border border-border bg-white p-2"
                />
                <p className="mt-2 text-[11px] uppercase tracking-wide text-muted-foreground">
                  Manual key
                </p>
                <code className="mt-1 block truncate rounded-md border border-border bg-background px-2 py-1.5 font-mono text-xs">
                  {enrollment.secret}
                </code>
                <label className="mt-3 block text-xs text-muted-foreground">
                  Code from the app
                  <input
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                    className={inputClass}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    autoFocus
                    required
                  />
                </label>
                {error && <p className="mt-2 text-xs text-destructive">{error}</p>}
                <div className="mt-4 flex gap-2">
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground disabled:opacity-60"
                  >
                    {busy ? 'Confirming…' : 'Turn on'}
                  </button>
                  <button
                    type="button"
                    onClick={close}
                    className="rounded-md border border-border px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {step === 'recovery' && (
              <div className="mt-4">
                <p className="text-xs text-muted-foreground">
                  Save these now — each works once, and this is the only time they are shown.
                </p>
                <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-lg border border-border bg-background p-3 font-mono text-xs">
                  {recoveryCodes.map((value) => (
                    <span key={value}>{value}</span>
                  ))}
                </div>
                {notice && <p className="mt-2 text-xs text-highlight">{notice}</p>}
                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    onClick={() => void copyCodes()}
                    className="rounded-md border border-border px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground"
                  >
                    Copy all
                  </button>
                  <button
                    type="button"
                    onClick={close}
                    className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground"
                  >
                    Done
                  </button>
                </div>
              </div>
            )}

            {step === 'disable' && (
              <form onSubmit={submitDisable} className="mt-4">
                <p className="text-xs text-muted-foreground">
                  Enter a current authenticator code or one of your recovery codes.
                </p>
                <label className="mt-3 block text-xs text-muted-foreground">
                  Code
                  <input
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                    className={inputClass}
                    autoComplete="one-time-code"
                    autoFocus
                    required
                  />
                </label>
                {notice && <p className="mt-2 text-xs text-muted-foreground">{notice}</p>}
                {error && <p className="mt-2 text-xs text-destructive">{error}</p>}
                <div className="mt-4 flex gap-2">
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-md border border-destructive/60 px-3 py-1.5 text-xs text-destructive disabled:opacity-60"
                  >
                    {busy ? 'Confirming…' : 'Turn off two-factor'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStep('idle')
                      setCode('')
                      setError(null)
                      setNotice(null)
                    }}
                    className="rounded-md border border-border px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground"
                  >
                    Back
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  )
}
