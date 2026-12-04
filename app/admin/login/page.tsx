'use client'

import { FormEvent, useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { BrandLogo } from '@/components/brand-logo'
import { Button } from '@/components/ui/button'

type Step = 'credentials' | 'code' | 'enroll' | 'recovery'

type Enrollment = { secret: string; otpauthUrl: string; qrDataUrl: string }

const inputClass =
  'mt-1 h-9 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground'

function nextTarget(): string {
  const requested = new URLSearchParams(window.location.search).get('next')
  return requested === '/staff' ? '/staff' : '/admin'
}

export default function AdminLoginPage() {
  const router = useRouter()
  const [step, setStep] = useState<Step>('credentials')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null)
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)

  const enterDesk = useCallback(() => {
    router.replace(nextTarget())
    router.refresh()
  }, [router])

  const startEnrollment = useCallback(async () => {
    setBusy(true)
    setError(null)
    try {
      const response = await fetch('/api/admin/auth/totp/setup', { method: 'POST' })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Could not start authenticator setup')
      setEnrollment(data as Enrollment)
      setStep('enroll')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start authenticator setup')
      setStep('credentials')
    } finally {
      setBusy(false)
    }
  }, [])

  useEffect(() => {
    // Landing here with a live pending cookie means the password step is done;
    // the status endpoint tells us whether a code or an enrollment is needed.
    let cancelled = false
    async function resume() {
      try {
        const response = await fetch('/api/admin/auth/totp/status')
        if (!response.ok) return
        const data = (await response.json()) as { pending?: boolean; enabled?: boolean }
        if (cancelled || !data.pending) return
        if (data.enabled) setStep('code')
        else await startEnrollment()
      } catch {
        /* the credentials form is the safe fallback */
      }
    }
    void resume()
    return () => {
      cancelled = true
    }
  }, [startEnrollment])

  async function onCredentials(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const response = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Login failed')
      if (data.twoFactorRequired) {
        setStep('code')
        return
      }
      if (data.totpEnrollmentRequired) {
        await startEnrollment()
        return
      }
      enterDesk()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed')
    } finally {
      setBusy(false)
    }
  }

  async function onCode(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const response = await fetch('/api/admin/auth/totp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Verification failed')
      enterDesk()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed')
      setCode('')
    } finally {
      setBusy(false)
    }
  }

  async function onActivate(event: FormEvent) {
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
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not confirm the code')
      setCode('')
    } finally {
      setBusy(false)
    }
  }

  async function copyText(value: string) {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setError('Copy failed — select the text manually.')
    }
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-deck px-4 py-10">
      <div className="w-full max-w-sm rounded-xl border border-border bg-card p-6 shadow-[0_0_40px_-20px] shadow-primary/40">
        <BrandLogo href="/" />

        {step === 'credentials' && (
          <form onSubmit={onCredentials}>
            <h1 className="mt-5 text-lg font-semibold tracking-tight">Operations Desk</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Staff access only. Trader portal remains at /dashboard.
            </p>
            <label className="mt-5 block text-xs text-muted-foreground">
              Email
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className={inputClass}
                autoComplete="username"
                required
              />
            </label>
            <label className="mt-3 block text-xs text-muted-foreground">
              Password
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className={inputClass}
                autoComplete="current-password"
                required
              />
            </label>
            {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
            <Button type="submit" className="mt-5 w-full" disabled={busy}>
              {busy ? 'Authenticating…' : 'Continue'}
            </Button>
          </form>
        )}

        {step === 'code' && (
          <form onSubmit={onCode}>
            <h1 className="mt-5 text-lg font-semibold tracking-tight">Two-factor code</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Open your authenticator app and enter the current code for PFT Operations.
            </p>
            <label className="mt-5 block text-xs text-muted-foreground">
              6-digit code or recovery code
              <input
                value={code}
                onChange={(event) => setCode(event.target.value)}
                className={`${inputClass} tracking-[0.3em]`}
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                required
              />
            </label>
            {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
            <Button type="submit" className="mt-5 w-full" disabled={busy}>
              {busy ? 'Verifying…' : 'Verify and enter'}
            </Button>
            <button
              type="button"
              onClick={() => {
                setError(null)
                setCode('')
                setStep('credentials')
                setPassword('')
              }}
              className="mt-3 w-full text-center text-xs text-muted-foreground underline-offset-4 hover:underline"
            >
              Start over
            </button>
          </form>
        )}

        {step === 'enroll' && enrollment && (
          <form onSubmit={onActivate}>
            <h1 className="mt-5 text-lg font-semibold tracking-tight">Set up your authenticator</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Scan this with Google Authenticator, Authy, 1Password or any TOTP app. It is required
              before the desk opens.
            </p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={enrollment.qrDataUrl}
              alt="Authenticator QR code"
              width={200}
              height={200}
              className="mx-auto mt-4 rounded-lg border border-border bg-white p-2"
            />
            <p className="mt-3 text-[11px] uppercase tracking-wide text-muted-foreground">
              Or enter this key manually
            </p>
            <div className="mt-1 flex items-center gap-2">
              <code className="flex-1 truncate rounded-md border border-border bg-background px-2 py-1.5 font-mono text-xs">
                {enrollment.secret}
              </code>
              <button
                type="button"
                onClick={() => void copyText(enrollment.secret)}
                className="rounded-md border border-border px-2 py-1.5 text-xs text-muted-foreground hover:text-foreground"
              >
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <label className="mt-4 block text-xs text-muted-foreground">
              Code from the app
              <input
                value={code}
                onChange={(event) => setCode(event.target.value)}
                className={`${inputClass} tracking-[0.3em]`}
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                required
              />
            </label>
            {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
            <Button type="submit" className="mt-5 w-full" disabled={busy}>
              {busy ? 'Confirming…' : 'Turn on two-factor'}
            </Button>
          </form>
        )}

        {step === 'recovery' && (
          <div>
            <h1 className="mt-5 text-lg font-semibold tracking-tight">Save your recovery codes</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Each code works once if you lose the authenticator. This is the only time they are
              shown.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-lg border border-border bg-background p-3 font-mono text-xs">
              {recoveryCodes.map((value) => (
                <span key={value}>{value}</span>
              ))}
            </div>
            <button
              type="button"
              onClick={() => void copyText(recoveryCodes.join('\n'))}
              className="mt-2 w-full rounded-md border border-border px-2 py-1.5 text-xs text-muted-foreground hover:text-foreground"
            >
              {copied ? 'Copied' : 'Copy all codes'}
            </button>
            <Button type="button" className="mt-4 w-full" onClick={enterDesk}>
              I saved them — enter desk
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
