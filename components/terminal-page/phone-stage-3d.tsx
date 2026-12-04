'use client'

import dynamic from 'next/dynamic'

/**
 * The 3D stage is client-only: drei's <Html> touches `document` while
 * rendering, so it cannot be server-rendered. Same pattern as
 * components/home/hero-space-scene.tsx.
 */
const PhoneStage3D = dynamic(() => import('./phone-3d').then((mod) => mod.PhoneStage3D), {
  ssr: false,
  loading: () => (
    <div className="mx-auto aspect-[1320/2868] w-full max-w-[340px] animate-pulse rounded-[52px] bg-white/[0.04] motion-reduce:animate-none" />
  ),
})

export function PhoneStage3DLazy() {
  return <PhoneStage3D />
}
