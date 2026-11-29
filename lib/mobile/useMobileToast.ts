'use client'

import { create } from 'zustand'

type ToastState = {
  message: string | null
  show: (message: string) => void
  clear: () => void
}

let toastTimer: ReturnType<typeof setTimeout> | undefined

/** Short-lived success toast for mobile actions (3 s, spec §6). */
export const useMobileToast = create<ToastState>((set) => ({
  message: null,
  show: (message) => {
    if (toastTimer) clearTimeout(toastTimer)
    set({ message })
    toastTimer = setTimeout(() => set({ message: null }), 3_000)
  },
  clear: () => {
    if (toastTimer) clearTimeout(toastTimer)
    set({ message: null })
  },
}))
