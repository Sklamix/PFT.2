'use client'

import { create } from 'zustand'

/**
 * Globally selected trading account, shared between the Overview cockpit and
 * the Payouts & Certificates page so both views always show the same account.
 */
type SelectedAccountState = {
  accountId: string
  select: (id: string) => void
}

const STORAGE_KEY = 'pft.selectedAccount'

function storedAccountId(): string {
  if (typeof window === 'undefined') return ''
  try {
    return window.sessionStorage.getItem(STORAGE_KEY) ?? ''
  } catch {
    return ''
  }
}

export const useSelectedAccount = create<SelectedAccountState>((set) => ({
  accountId: storedAccountId(),
  select: (id) => {
    try {
      window.sessionStorage.setItem(STORAGE_KEY, id)
    } catch {
      // Storage may be unavailable; the in-memory selection still applies.
    }
    set({ accountId: id })
  },
}))
