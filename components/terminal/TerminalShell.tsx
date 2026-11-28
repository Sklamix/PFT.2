'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { SidebarContent } from '@/components/dashboard/sidebar'
import { SidebarFrame } from '@/components/dashboard/sidebar-frame'
import { useTraderMe } from '@/hooks/use-trader-me'
import { Button } from '@/components/ui/button'
import { Menu } from 'lucide-react'
import { TerminalWorkspace } from './TerminalWorkspace'

export function TerminalShell() {
  const trader = useTraderMe()
  const router = useRouter()
  const [menuOpen, setMenuOpen] = useState(false)

  return (
  <SidebarFrame view="terminal" onNavigate={() => router.push('/dashboard')} user={trader}>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" className="w-72 border-border bg-sidebar p-0">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SheetDescription className="sr-only">Dashboard sections</SheetDescription>
          <SidebarContent
            user={trader}
            view="terminal"
            onNavigate={() => {
              setMenuOpen(false)
              router.push('/dashboard')
            }}
          />
        </SheetContent>
      </Sheet>

      <div className="flex min-h-dvh min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-2 border-b border-border px-3 py-2 lg:hidden">
          <Button variant="ghost" size="icon" onClick={() => setMenuOpen(true)} aria-label="Open navigation">
            <Menu className="size-5" />
          </Button>
          <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Live terminal</p>
        </div>
        <TerminalWorkspace />
      </div>
    </SidebarFrame>
  )
}
