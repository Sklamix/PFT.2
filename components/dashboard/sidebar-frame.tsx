'use client'

import { useSyncExternalStore, type CSSProperties, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { useSidebarCollapsed } from '@/lib/stores/useSidebarCollapsed'
import type { DashboardView, DeskNavId } from './nav-config'
import { SidebarContent } from './sidebar'

type SidebarFrameProps = {
  children: ReactNode
  mobile?: boolean
  view: DeskNavId
  onNavigate: (view: DashboardView) => void
  user?: { name: string; email: string; badge?: string } | null
}

export function SidebarFrame({ children, mobile = false, view, onNavigate, user }: SidebarFrameProps) {
  const collapsed = useSidebarCollapsed((state) => state.collapsed)
  const toggle = useSidebarCollapsed((state) => state.toggle)
  // Server snapshot is expanded; client snapshot switches after hydration.
  const mounted = useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  )

  const isCollapsed = !mobile && mounted && collapsed
  const width = isCollapsed ? 76 : 256

  return (
    <div
      className="flex min-h-dvh bg-transparent transition-[padding-left] duration-300 ease-out motion-reduce:transition-none lg:pl-[var(--sidebar-width)]"
      style={{ '--sidebar-width': `${width}px` } as CSSProperties}
    >
      <aside
        id="pft-sidebar"
        aria-label="Navigation"
        className={cn(
          'fixed inset-y-0 left-0 z-40 hidden border-r border-border bg-sidebar transition-[width] duration-300 ease-out motion-reduce:transition-none lg:block',
          isCollapsed ? 'w-[76px]' : 'w-64',
        )}
      >
        <SidebarContent view={view} onNavigate={onNavigate} user={user} collapsed={isCollapsed} onToggle={toggle} />
      </aside>
      {children}
    </div>
  )
}
