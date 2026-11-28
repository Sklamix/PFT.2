'use client'

import { create } from 'zustand'

const STORAGE_KEY = 'pft.sidebar.collapsed'

type SidebarCollapsedState = {
  collapsed: boolean
  toggle: () => void
}

function initialCollapsed(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return window.localStorage.getItem(STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

export const useSidebarCollapsed = create<SidebarCollapsedState>((set) => ({
  collapsed: initialCollapsed(),
  toggle: () =>
    set((state) => {
      const collapsed = !state.collapsed
      try {
        if (typeof window !== 'undefined') window.localStorage.setItem(STORAGE_KEY, collapsed ? '1' : '0')
      } catch {
        // Storage may be unavailable; the in-memory state still applies.
      }
      return { collapsed }
    }),
}))
