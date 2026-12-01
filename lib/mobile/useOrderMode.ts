'use client'

import { create } from 'zustand'

import { useOrderTicketStore } from '@/lib/stores/useOrderTicketStore'

export type OrderMode = 'none' | 'market' | 'limit'

type OrderModeStore = {
  mode: OrderMode
  setMode: (mode: OrderMode) => void
  reset: () => void
}

/** Whether the chart is idle or preparing a market/limit ticket. */
export const useOrderMode = create<OrderModeStore>((set) => ({
  mode: 'none',
  setMode: (mode) => {
    if (mode === 'none') useOrderTicketStore.getState().clearDraft()
    set({ mode })
  },
  reset: () => {
    useOrderTicketStore.getState().clearDraft()
    set({ mode: 'none' })
  },
}))
