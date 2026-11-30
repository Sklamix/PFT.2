import type { Metadata } from 'next'
import { CopyClient } from './copy-client'

export const metadata: Metadata = {
  title: 'Copy value — Professional Funded Trader',
  robots: { index: false },
}

export default function CopyPage() {
  return <CopyClient />
}
