'use client'

import { create } from 'zustand'

export interface Toast {
  id: number
  text: string
  /** Acción opcional — «Deshacer» en vez de pedir confirmación antes de quitar. */
  action?: { label: string; run: () => void }
}

interface UiState {
  cartOpen: boolean
  menuOpen: boolean
  /** La barra fija de compra de la ficha está a la vista (solo teléfono). */
  buyBarOpen: boolean
  toasts: Toast[]
  openCart: () => void
  closeCart: () => void
  toggleMenu: (open?: boolean) => void
  setBuyBarOpen: (open: boolean) => void
  toast: (text: string, action?: Toast['action']) => void
  dismiss: (id: number) => void
}

let seq = 0

export const useUi = create<UiState>()((set, get) => ({
  cartOpen: false,
  menuOpen: false,
  buyBarOpen: false,
  toasts: [],

  openCart: () => set({ cartOpen: true, menuOpen: false }),
  closeCart: () => set({ cartOpen: false }),
  toggleMenu: (open) => set((s) => ({ menuOpen: open ?? !s.menuOpen, cartOpen: false })),
  setBuyBarOpen: (open) => set({ buyBarOpen: open }),

  toast: (text, action) => {
    seq += 1
    const id = seq
    set({ toasts: [...get().toasts, { id, text, action }].slice(-3) })
    window.setTimeout(() => get().dismiss(id), action ? 6000 : 3600)
  },

  dismiss: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
}))
