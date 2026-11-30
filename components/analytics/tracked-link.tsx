'use client'

import type { AnchorHTMLAttributes } from 'react'
import type { AnalyticsEventName, AnalyticsProps } from '@/lib/analytics/events'
import { trackEvent } from '@/lib/analytics/track'

/** Plain anchor with one analytics event, usable from server-rendered sections. */
export function TrackedLink({
  href,
  event,
  eventProps,
  onClick,
  children,
  ...rest
}: AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: string
  event: AnalyticsEventName
  eventProps?: AnalyticsProps
}) {
  return (
    <a
      href={href}
      onClick={(click) => {
        trackEvent(event, eventProps)
        onClick?.(click)
      }}
      {...rest}
    >
      {children}
    </a>
  )
}
