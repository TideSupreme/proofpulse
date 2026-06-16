'use client'

import { useCallback, useEffect, type CSSProperties } from 'react'
import { useTideCloak } from '@tidecloak/nextjs'
import { useRouter } from 'next/navigation'

export default function LoginPage() {
  const { login, authenticated, isInitializing } = useTideCloak()
  const router = useRouter()

  const onLogin = useCallback(() => {
    login()
  }, [login])

  useEffect(() => {
    if (authenticated) router.push('/home')
  }, [authenticated, router])

  return (
    <main style={pageStyle}>
      <section style={heroStyle}>
        <div style={brandRowStyle}>
          <div style={markStyle}>PP</div>
          <div>
            <strong style={{ letterSpacing: '-0.03em' }}>ProofPulse</strong>
            <div style={eyebrowStyle}>Advertise without surveillance</div>
          </div>
        </div>

        <div style={gridStyle}>
          <div>
            <div style={chipStyle}>Tide-backed ad receipts</div>
            <h1 style={headlineStyle}>Count humans, not cookies.</h1>
            <p style={subheadStyle}>
              ProofPulse lets advertisers verify one-time impressions and conversions from real eligible viewers without tracking people across the web or trusting the ad network's private dashboard.
            </p>
            <button onClick={onLogin} style={buttonStyle} disabled={isInitializing}>
              {isInitializing ? 'Preparing Tide…' : 'Continue with Tide'}
            </button>
            <p style={finePrintStyle}>Threshold-authenticated viewer. Anonymous public count. Private receipt sealed to the user.</p>
          </div>

          <div style={mockScreenStyle} aria-label="ProofPulse product preview">
            <div style={screenTopStyle}>
              <span style={dotStyle} />
              <span style={dotStyle} />
              <span style={dotStyle} />
              <strong style={{ marginLeft: 'auto', fontSize: 12 }}>Live audit</strong>
            </div>
            <div style={receiptCardStyle}>
              <div style={{ color: '#F5B84B', fontWeight: 800 }}>VERIFIED IMPRESSION</div>
              <h2 style={{ margin: '8px 0', fontSize: 24 }}>1 human · 1 count</h2>
              <p style={{ margin: 0, color: '#D8E6DF', lineHeight: 1.55 }}>Viewer identity stays hidden. Publisher cannot mint a second receipt for the same Tide-authenticated human.</p>
            </div>
            <div style={metricRowStyle}>
              <div style={metricStyle}><b>98.4%</b><span>human confidence</span></div>
              <div style={metricStyle}><b>0</b><span>duplicate accepts</span></div>
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}

const pageStyle: CSSProperties = { minHeight: '100vh', background: 'radial-gradient(circle at 20% 10%, #D8FFF1 0, transparent 28%), linear-gradient(135deg, #F7F3EA 0%, #EBF7F1 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, boxSizing: 'border-box' }
const heroStyle: CSSProperties = { width: 'min(1120px, 100%)', background: 'rgba(255,255,255,0.78)', border: '1px solid rgba(20,20,20,0.08)', borderRadius: 24, padding: 40, boxShadow: '0 24px 80px rgba(20,20,20,0.14)' }
const brandRowStyle: CSSProperties = { display: 'flex', alignItems: 'center', gap: 12, marginBottom: 40, color: '#141414' }
const markStyle: CSSProperties = { width: 44, height: 44, borderRadius: 14, background: '#083D35', color: '#F5B84B', display: 'grid', placeItems: 'center', fontWeight: 900, boxShadow: '0 12px 30px rgba(8,61,53,0.25)' }
const eyebrowStyle: CSSProperties = { color: '#61706A', fontSize: 13, marginTop: 2 }
const gridStyle: CSSProperties = { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(320px, 460px)', gap: 40, alignItems: 'center' }
const chipStyle: CSSProperties = { display: 'inline-flex', background: '#D8FFF1', color: '#083D35', borderRadius: 999, padding: '8px 12px', fontSize: 13, fontWeight: 800, marginBottom: 16 }
const headlineStyle: CSSProperties = { fontSize: 56, lineHeight: 0.95, letterSpacing: '-0.06em', margin: '0 0 16px', maxWidth: 620 }
const subheadStyle: CSSProperties = { fontSize: 18, lineHeight: 1.55, color: '#485651', margin: '0 0 24px', maxWidth: 620 }
const buttonStyle: CSSProperties = { border: 0, borderRadius: 16, padding: '14px 22px', background: '#083D35', color: '#FFFFFF', fontWeight: 900, fontSize: 15, cursor: 'pointer', boxShadow: '0 14px 32px rgba(8,61,53,0.25)' }
const finePrintStyle: CSSProperties = { color: '#61706A', fontSize: 13, marginTop: 14 }
const mockScreenStyle: CSSProperties = { background: '#083D35', color: '#FFFFFF', borderRadius: 24, padding: 18, boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.08), 0 30px 70px rgba(8,61,53,0.3)' }
const screenTopStyle: CSSProperties = { display: 'flex', gap: 6, alignItems: 'center', marginBottom: 16, color: '#D8E6DF' }
const dotStyle: CSSProperties = { width: 10, height: 10, borderRadius: 99, background: '#F5B84B', opacity: 0.85 }
const receiptCardStyle: CSSProperties = { borderRadius: 20, padding: 22, background: 'linear-gradient(135deg, rgba(255,255,255,0.14), rgba(255,255,255,0.06))', border: '1px solid rgba(255,255,255,0.14)' }
const metricRowStyle: CSSProperties = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 12 }
const metricStyle: CSSProperties = { background: '#FFFFFF', color: '#083D35', borderRadius: 16, padding: 16, display: 'grid', gap: 3 }
