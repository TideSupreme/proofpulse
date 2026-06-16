import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { TideCloakProvider } from '@tidecloak/nextjs'
import tcConfig from '../tidecloak.json'

export const metadata: Metadata = {
  title: 'ProofPulse — Ads without surveillance',
  description: 'Anonymous, Tide-backed receipts for verifiable ad impressions and conversions.',
}

interface RootLayoutProps {
  children: ReactNode
}

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="en">
      <body style={{ margin: 0, background: '#F7F3EA', color: '#141414', fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif' }}>
        <TideCloakProvider config={{ ...tcConfig, useDPoP: false }}>
          {children}
        </TideCloakProvider>
      </body>
    </html>
  )
}
