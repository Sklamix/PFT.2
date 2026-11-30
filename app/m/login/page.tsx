'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff, Loader2 } from 'lucide-react'

import { MOBILE_COPY } from '@/lib/mobile/copy'
import { useRememberedLogin } from '@/lib/mobile/useRememberedLogin'

const OTHER_SERVER = '__other__'

type StepUpState = { email: string; accountId: string }

function errorText(status: number, fallback: string) {
  if (status === 429) return MOBILE_COPY.login.rateLimited
  if (status === 401) return MOBILE_COPY.login.invalid
  if (status >= 500) return MOBILE_COPY.login.unavailable
  return fallback
}

export default function MobileLoginPage() {
  const router = useRouter()
  const { login, setLogin, server, setServer, remember } = useRememberedLogin()
  const [servers, setServers] = useState<string[]>([])
  const [useCustomServer, setUseCustomServer] = useState(false)
  const [customServer, setCustomServer] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [stepUp, setStepUp] = useState<StepUpState | null>(null)
  const [code, setCode] = useState('')
  const [codeError, setCodeError] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    void (async () => {
      try {
        const response = await fetch('/api/auth/terminal-servers', {
          cache: 'no-store',
          signal: controller.signal,
        })
        if (!response.ok) throw new Error('Server list unavailable')
        const data = (await response.json()) as { servers?: unknown }
        const list = Array.isArray(data.servers)
          ? data.servers.filter((value): value is string => typeof value === 'string' && value.length > 0)
          : []
        setServers(list)
        // If the remembered server is not offered, fall back to free input —
        // the form must never become unusable because the list failed to load.
        if (list.length === 0) {
          setUseCustomServer(true)
          setCustomServer(server)
        } else if (server && !list.includes(server)) {
          setUseCustomServer(true)
          setCustomServer(server)
        } else if (!server) {
          // The select renders the first option, so the state must hold it too.
          // Without this the button stays disabled while the field looks filled.
          setUseCustomServer(false)
          setServer(list[0])
        }
      } catch (error) {
        // A cancelled request (remount, StrictMode double-effect) is not a failure:
        // treating it as one silently switches the server field to free text and
        // leaves the sign-in button disabled.
        if (error instanceof Error && error.name === 'AbortError') return
        setUseCustomServer(true)
        setCustomServer(server)
      }
    })()
    return () => controller.abort()
  }, [server, setServer])

  const activeServer = useCustomServer ? customServer.trim() : server || servers[0] || ''

  async function submitLogin(event: React.FormEvent) {
    event.preventDefault()
    if (busy || !login.trim() || !activeServer || !password) return
    setBusy(true)
    setError(null)
    try {
      const response = await fetch('/api/auth/terminal-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({ login: login.trim(), server: activeServer, password }),
      })
      const data = (await response.json().catch(() => ({}))) as {
        error?: string
        stepUp?: boolean
        email?: string
        accountId?: string
      }
      if (response.ok && data.stepUp && data.email && data.accountId) {
        setStepUp({ email: data.email, accountId: data.accountId })
        return
      }
      if (!response.ok) {
        setError(errorText(response.status, data.error ?? MOBILE_COPY.login.invalid))
        return
      }
      remember(login.trim(), activeServer)
      router.replace('/m')
    } catch {
      setError(MOBILE_COPY.login.unavailable)
    } finally {
      setBusy(false)
    }
  }

  async function submitCode(event: React.FormEvent) {
    event.preventDefault()
    if (!stepUp || busy || !/^\d{6}$/.test(code)) return
    setBusy(true)
    setCodeError(null)
    try {
      const response = await fetch('/api/auth/verify-step-up', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({ email: stepUp.email, code }),
      })
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string }
        setCodeError(data.error ?? MOBILE_COPY.login.invalidCode)
        return
      }
      await fetch('/api/terminal/active-account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({ accountId: stepUp.accountId }),
      }).catch(() => undefined)
      remember(login.trim(), activeServer)
      router.replace('/m')
    } catch {
      setCodeError(MOBILE_COPY.login.unavailable)
    } finally {
      setBusy(false)
    }
  }

  async function resendCode() {
    if (!stepUp || busy) return
    setBusy(true)
    setCodeError(null)
    try {
      const response = await fetch('/api/auth/step-up-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({ email: stepUp.email }),
      })
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string }
        setCodeError(data.error ?? MOBILE_COPY.login.unavailable)
      }
    } catch {
      setCodeError(MOBILE_COPY.login.unavailable)
    } finally {
      setBusy(false)
    }
  }

  const fieldClass =
    'h-12 w-full rounded-[10px] border border-border bg-card px-3 text-base text-foreground outline-none focus:border-primary'
  const labelClass = 'mb-1.5 block text-[13px] text-muted-foreground'

  return (
    <div className="flex min-h-dvh flex-col bg-background px-6 pb-[calc(24px+env(safe-area-inset-bottom))] pt-[calc(32px+env(safe-area-inset-top))] text-foreground">
      <h1 className="text-[28px] font-semibold tracking-tight">{MOBILE_COPY.login.title}</h1>
      <p className="mb-8 mt-2 text-[13px] text-muted-foreground">{MOBILE_COPY.login.hint}</p>

      {stepUp ? (
        <form onSubmit={submitCode} className="flex flex-col gap-4">
          <p className="text-base font-medium">{MOBILE_COPY.login.stepUpTitle}</p>
          <p className="text-sm text-muted-foreground">{MOBILE_COPY.login.stepUpHint}</p>
          <div>
            <label className={labelClass} htmlFor="mobile-step-up-code">{MOBILE_COPY.login.stepUpCode}</label>
            <input
              id="mobile-step-up-code"
              className={`${fieldClass} font-mono tabular-nums tracking-[0.3em]`}
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]*"
              maxLength={6}
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
            />
          </div>
          {codeError && <p role="alert" className="text-sm text-[#f43f5e]">{codeError}</p>}
          <button
            type="submit"
            disabled={busy || !/^\d{6}$/.test(code)}
            className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-[10px] bg-primary text-base font-medium text-background disabled:opacity-50"
          >
            {busy && <Loader2 aria-hidden className="h-4 w-4 animate-spin" />}
            {busy ? MOBILE_COPY.login.verifying : MOBILE_COPY.login.verify}
          </button>
          <button type="button" onClick={() => void resendCode()} disabled={busy} className="min-h-12 text-sm text-primary disabled:opacity-50">
            {MOBILE_COPY.login.resendCode}
          </button>
        </form>
      ) : (
        <form onSubmit={submitLogin} className="flex flex-col gap-4">
          <div>
            <label className={labelClass} htmlFor="mobile-login">{MOBILE_COPY.login.login}</label>
            <input
              id="mobile-login"
              className={`${fieldClass} font-mono tabular-nums`}
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="username"
              enterKeyHint="go"
              value={login}
              onChange={(event) => setLogin(event.target.value)}
            />
          </div>

          <div>
            <label className={labelClass} htmlFor="mobile-password">{MOBILE_COPY.login.password}</label>
            <div className="relative">
              <input
                id="mobile-password"
                type={showPassword ? 'text' : 'password'}
                className={`${fieldClass} pr-12`}
                autoComplete="current-password"
                enterKeyHint="go"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              <button
                type="button"
                aria-label={showPassword ? MOBILE_COPY.login.hidePassword : MOBILE_COPY.login.showPassword}
                onClick={() => setShowPassword((value) => !value)}
                className="absolute right-0 top-0 flex h-12 w-12 items-center justify-center text-muted-foreground"
              >
                {showPassword ? <EyeOff aria-hidden className="h-5 w-5" /> : <Eye aria-hidden className="h-5 w-5" />}
              </button>
            </div>
          </div>

          <div>
            <label className={labelClass} htmlFor="mobile-server">{MOBILE_COPY.login.server}</label>
            {useCustomServer ? (
              <input
                id="mobile-server"
                className={fieldClass}
                value={customServer}
                autoCapitalize="none"
                enterKeyHint="go"
                onChange={(event) => setCustomServer(event.target.value)}
              />
            ) : (
              <select
                id="mobile-server"
                className={fieldClass}
                value={server}
                onChange={(event) => {
                  if (event.target.value === OTHER_SERVER) {
                    setUseCustomServer(true)
                    setCustomServer('')
                  } else {
                    setServer(event.target.value)
                  }
                }}
              >
                {servers.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
                <option value={OTHER_SERVER}>{MOBILE_COPY.login.otherServer}</option>
              </select>
            )}
          </div>

          {error && <p role="alert" className="text-sm text-[#f43f5e]">{error}</p>}

          <button
            type="submit"
            disabled={busy || !login.trim() || !activeServer || !password}
            className="mt-2 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-[10px] bg-primary text-base font-medium text-background disabled:opacity-50"
          >
            {busy && <Loader2 aria-hidden className="h-4 w-4 animate-spin" />}
            {busy ? MOBILE_COPY.login.signingIn : MOBILE_COPY.login.signIn}
          </button>
          <p className="text-center text-[13px] leading-relaxed text-muted-foreground">{MOBILE_COPY.login.hint}</p>
        </form>
      )}
    </div>
  )
}
