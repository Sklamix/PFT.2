'use client'

import { create } from 'zustand'

export type OrderSide = 'BUY' | 'SELL'
export type QuoteSnapshot = { bid: number; ask: number } | null

export type OrderIntent = {
  symbol: string
  side: OrderSide
  quote: QuoteSnapshot
  /** Generated once when the sheet opens and kept across retries. */
  idempotencyKey: string
}

type OrderSheetStore = {
  intent: OrderIntent | null
  open: (input: Omit<OrderIntent, 'idempotencyKey'>) => void
  close: () => void
}

export const useOrderSheet = create<OrderSheetStore>((set) => ({
  intent: null,
  open: (input) =>
    set({
      intent: {
        ...input,
        idempotencyKey:
          typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      },
    }),
  close: () => set({ intent: null }),
}))
