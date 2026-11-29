'use client'

import { useCallback, useMemo, useState, useSyncExternalStore } from 'react'

export const REMEMBERED_LOGIN_KEY = 'pft.terminal.login'

type RememberedLogin = { login: string; server: string }
const CHANGE_EVENT = 'pft-terminal-login-change'

function subscribe(callback: () => void) {
  window.addEventListener(CHANGE_EVENT, callback)
  window.addEventListener('storage', callback)
  return () => {
    window.removeEventListener(CHANGE_EVENT, callback)
    window.removeEventListener('storage', callback)
  }
}

function getSnapshot() {
  try {
    return window.localStorage.getItem(REMEMBERED_LOGIN_KEY) ?? ''
  } catch {
    return ''
  }
}

function getServerSnapshot() {
  return ''
}

/** Remembers only the login and server — never the password (spec §5.2). */
export function useRememberedLogin() {
  const raw = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
  const restored = useMemo<RememberedLogin>(() => {
    try {
      const parsed = JSON.parse(raw) as Partial<RememberedLogin>
      return {
        login: typeof parsed.login === 'string' ? parsed.login : '',
        server: typeof parsed.server === 'string' ? parsed.server : '',
      }
    } catch {
      return { login: '', server: '' }
    }
  }, [raw])
  const [overrides, setOverrides] = useState<Partial<RememberedLogin>>({})

  const login = overrides.login ?? restored.login
  const server = overrides.server ?? restored.server
  const setLogin = useCallback((value: string) => setOverrides((current) => ({ ...current, login: value })), [])
  const setServer = useCallback((value: string) => setOverrides((current) => ({ ...current, server: value })), [])

  const remember = useCallback((nextLogin: string, nextServer: string) => {
    setOverrides({ login: nextLogin, server: nextServer })
    try {
      window.localStorage.setItem(REMEMBERED_LOGIN_KEY, JSON.stringify({ login: nextLogin, server: nextServer }))
      window.dispatchEvent(new Event(CHANGE_EVENT))
    } catch {
      // The session still works without persistence.
    }
  }, [])

  return { login, setLogin, server, setServer, remember }
}
