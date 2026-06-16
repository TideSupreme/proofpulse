'use client'

import Link from 'next/link'
import { useTideCloak } from '@tidecloak/nextjs'
import { useCallback, useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { readStore, type ProofPulseStore } from '../lib/proofpulse'

const featureLinks = [
  { href: '/campaigns', title: 'Campaign Studio', body: 'Create a campaign brief and seal the buyer-only memo with Tide.', cta: 'Create campaign' },
  { href: '/receipts', title: 'Human Receipt Mint', body: 'A viewer turns one eligible ad view into one anonymous receipt.', cta: 'Mint receipt' },
  { href: '/conversions', title: 'Conversion Proof', body: 'Attach a purchase outcome to the original anonymous receipt.', cta: 'Prove conversion' },
  { href: '/audit', title: 'Public Audit Board', body: 'See the verifiable count change without trusting the ad network.', cta: 'Open audit' },
]

export default function HomePage() {
  const { logout, getValueFromIdToken, authenticated, login } = useTideCloak()
  const [store, setStore] = useState<ProofPulseStore>({ campaigns: [], receipts: [], conversions: [] })
  const [username, setUsername] = useState('Tide viewer')

  useEffect(() => {
    const refresh = () => setStore(readStore())
    refresh()
    window.addEventListener('proofpulse-store', refresh)
    setUsername(getValueFromIdToken('preferred_username') || 'Tide viewer')
    return () => window.removeEventListener('proofpulse-store', refresh)
  }, [getValueFromIdToken])

  const onLogout = useCallback(() => logout(), [logout])

  if (!authenticated) {
    return <Shell><Hero title="ProofPulse is Tide-gated" body="Continue with Tide to create campaigns and mint anonymous receipts." action={<button style={buttonStyle} onClick={() => login()}>Continue with Tide</button>} /></Shell>
  }

  return (
    <Shell>
      <header style={topbarStyle}>
        <Brand />
        <button onClick={onLogout} style={ghostButtonStyle}>Log out</button>
      </header>
      <Hero
        title={`Welcome, ${username}. Audit ads without tracking people.`}
        body="Create a campaign, mint a one-time human impression, attach a conversion, then watch the public count update from Tide-backed proof instead of publisher promises."
        action={<Link href="/receipts" style={buttonStyle}>Mint first receipt</Link>}
      />
      <section style={metricGridStyle}>
        <Metric label="Campaigns" value={store.campaigns.length} note="buyer briefs" />
        <Metric label="Human receipts" value={store.receipts.length} note="duplicates suppressed" />
        <Metric label="Conversions" value={store.conversions.length} note="linked outcomes" />
      </section>
      <section style={featureGridStyle}>
        {featureLinks.map((item) => (
          <Link key={item.href} href={item.href} style={featureCardStyle}>
            <span style={chipStyle}>Proof route</span>
            <h2 style={cardTitleStyle}>{item.title}</h2>
            <p style={cardBodyStyle}>{item.body}</p>
            <strong style={{ color: '#083D35' }}>{item.cta} →</strong>
          </Link>
        ))}
      </section>
    </Shell>
  )
}

function Shell({ children }: { children: ReactNode }) {
  return <main style={pageStyle}>{children}</main>
}

function Brand() {
  return <div style={brandStyle}><span style={markStyle}>PP</span><span><b>ProofPulse</b><small>Audit without trusting the ad network</small></span></div>
}

function Hero({ title, body, action }: { title: string; body: string; action: ReactNode }) {
  return <section style={heroStyle}><span style={chipStyle}>Tide-powered ad integrity</span><h1 style={headlineStyle}>{title}</h1><p style={subheadStyle}>{body}</p>{action}</section>
}

function Metric({ label, value, note }: { label: string; value: number; note: string }) {
  return <div style={metricStyle}><span>{label}</span><strong>{value}</strong><small>{note}</small></div>
}

const pageStyle: CSSProperties = { minHeight: '100vh', padding: 24, background: 'linear-gradient(135deg, #F7F3EA 0%, #E7F7F0 100%)', boxSizing: 'border-box' }
const topbarStyle: CSSProperties = { maxWidth: 1120, margin: '0 auto 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }
const brandStyle: CSSProperties = { display: 'flex', gap: 12, alignItems: 'center', color: '#141414' }
const markStyle: CSSProperties = { width: 42, height: 42, borderRadius: 14, background: '#083D35', color: '#F5B84B', display: 'grid', placeItems: 'center', fontWeight: 900 }
const ghostButtonStyle: CSSProperties = { border: '1px solid rgba(8,61,53,0.18)', borderRadius: 14, padding: '10px 14px', background: '#FFFFFF', color: '#083D35', cursor: 'pointer', fontWeight: 800 }
const heroStyle: CSSProperties = { maxWidth: 1120, margin: '0 auto', background: '#FFFFFF', borderRadius: 24, padding: 40, boxShadow: '0 24px 80px rgba(20,20,20,0.12)', border: '1px solid rgba(20,20,20,0.08)' }
const chipStyle: CSSProperties = { display: 'inline-flex', borderRadius: 999, padding: '7px 11px', background: '#D8FFF1', color: '#083D35', fontSize: 12, fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.04em' }
const headlineStyle: CSSProperties = { fontSize: 40, lineHeight: 1.05, letterSpacing: '-0.05em', margin: '18px 0 12px', maxWidth: 760 }
const subheadStyle: CSSProperties = { color: '#485651', fontSize: 16, lineHeight: 1.55, maxWidth: 760, margin: '0 0 22px' }
const buttonStyle: CSSProperties = { display: 'inline-flex', textDecoration: 'none', border: 0, borderRadius: 16, padding: '13px 18px', background: '#083D35', color: '#FFFFFF', fontWeight: 900, cursor: 'pointer', boxShadow: '0 14px 30px rgba(8,61,53,0.22)' }
const metricGridStyle: CSSProperties = { maxWidth: 1120, margin: '20px auto', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }
const metricStyle: CSSProperties = { background: '#083D35', color: '#FFFFFF', borderRadius: 20, padding: 20, display: 'grid', gap: 6 }
const featureGridStyle: CSSProperties = { maxWidth: 1120, margin: '20px auto 0', display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16 }
const featureCardStyle: CSSProperties = { background: '#FFFFFF', color: '#141414', textDecoration: 'none', borderRadius: 20, padding: 20, minHeight: 190, boxShadow: '0 16px 40px rgba(20,20,20,0.08)', border: '1px solid rgba(20,20,20,0.08)', display: 'flex', flexDirection: 'column', gap: 10 }
const cardTitleStyle: CSSProperties = { fontSize: 22, margin: '8px 0 0', letterSpacing: '-0.04em' }
const cardBodyStyle: CSSProperties = { color: '#61706A', lineHeight: 1.5, fontSize: 15, flex: 1 }
