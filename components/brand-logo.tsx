import { cn } from '@/lib/utils'

export function BrandLogo({
  className,
  href = '#top',
  terminal = false,
}: {
  className?: string
  href?: string
  /** Terminal product mode: two `Terminal` sub-labels + `Home` hover chip. Only `/terminal` passes `terminal`. */
  terminal?: boolean
}) {
  const square = (
    <span className="relative flex h-8 items-center rounded-md bg-linear-to-br from-primary to-highlight p-px">
      <span className="flex h-full items-center rounded-[5px] bg-background px-2 font-mono text-xs font-bold tracking-widest text-foreground">
        PFT
      </span>
    </span>
  )

  return (
    <a
      href={href}
      className={cn(
        'flex items-center gap-2.5 group relative',
        terminal ? 'items-start' : null,
        className,
      )}
      aria-label="PFT — Professional Funded Trader home"
    >
      {terminal ? (
        <span className="flex flex-col items-start gap-1">
          {square}
          <span className="whitespace-nowrap font-mono text-[8px] font-semibold uppercase leading-none tracking-[0.12em] text-highlight">
            Terminal
          </span>
        </span>
      ) : (
        square
      )}

      {terminal ? (
        <span className="hidden flex-col pt-2 text-sm font-semibold leading-tight tracking-tight text-foreground sm:flex">
          <span className="text-sm font-semibold leading-tight tracking-tight text-foreground">
            Professional
            <span className="block font-normal text-muted-foreground">Funded Trader</span>
          </span>
          <span className="mt-1 whitespace-nowrap font-mono text-[8px] font-normal leading-none tracking-[0.3em] text-highlight/80">
            terminal
          </span>
        </span>
      ) : (
        <span className="hidden text-sm font-semibold leading-tight tracking-tight text-foreground sm:block">
          Professional
          <span className="block font-normal text-muted-foreground">Funded Trader</span>
        </span>
      )}

      {terminal ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-full top-1/2 ml-3 hidden -translate-y-1/2 translate-x-1 whitespace-nowrap rounded-md border border-highlight/30 bg-highlight/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.18em] text-highlight opacity-0 shadow-[0_8px_24px_-12px_rgba(0,0,0,0.9)] transition-[opacity,transform] duration-300 ease-out group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100 motion-reduce:translate-x-0 motion-reduce:transition-none sm:block"
        >
          Home
        </span>
      ) : null}
    </a>
  )
}
