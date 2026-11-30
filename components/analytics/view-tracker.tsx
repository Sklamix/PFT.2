'use client'

import { useEffect } from 'react'
import type { AnalyticsEventName } from '@/lib/analytics/events'
import { trackEvent } from '@/lib/analytics/track'

/** Reports a one-time view when a section first enters the viewport. */
export function ViewTracker({ id, event }: { id: string; event: AnalyticsEventName }) {
  useEffect(() => {
    const target = document.getElementById(id)
    if (!target || !('IntersectionObserver' in window)) return

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        trackEvent(event)
        observer.disconnect()
      },
      { threshold: 0.15 },
    )
    observer.observe(target)
    return () => observer.disconnect()
  }, [id, event])

  return null
}
