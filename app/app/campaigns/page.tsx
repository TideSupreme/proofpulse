'use client'

import Link from 'next/link'
import { useTideCloak } from '@tidecloak/nextjs'
import { useState, type CSSProperties, type FormEvent } from 'react'
import { decodeTideResult, normalizeCampaignId, readStore, TAG, upsertCampaign, type Campaign } from '../lib/proofpulse'

export default function CampaignStudioPage() {
  const { authenticated, login, doEncrypt, doDecrypt, getValueFromIdToken } = useTideCloak()
  const [campaign, setCampaign] = useState<Campaign | null>(() => readStore().campaigns[0] || null)
  const [status, setStatus] = useState('Ready to seal a buyer brief with Tide.')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const form = new FormData(event.currentTarget)
    const id = normalizeCampaignId(String(form.get('campaignId') || ''))
    const payload = {
      buyer: getValueFromIdToken('preferred_username') || 'anonymous advertiser',
      campaignId: id,
      name: String(form.get('campaignName') || ''),
      audience: String(form.get('targetAudience') || ''),
      spendCap: String(form.get('spendCap') || ''),
      successMetric: String(form.get('successMetric') || ''),
      sealedAt: new Date().toISOString(),
    }

    try {
      const [ciphertext] = await doEncrypt([{ data: JSON.stringify(payload), tags: [TAG] }])
      const [plaintext] = await doDecrypt([{ encrypted: String(ciphertext), tags: [TAG] }])
      const next = upsertCampaign({
        id,
        name: payload.name,
        audience: payload.audience,
        spendCap: payload.spendCap,
        successMetric: payload.successMetric,
        privateCiphertext: String(ciphertext),
        privatePreview: decodeTideResult(plaintext),
        createdAt: payload.sealedAt,
      })
      setCampaign(next.campaigns[0])
      setStatus('Campaign live. The private buyer memo was encrypted and decrypted with Tide on this device.')
    } catch (err: any) {
      setError(err?.message || 'Tide sealing failed. Check _tide_message self-encrypt/decrypt roles.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main style={pageStyle}>
      <Nav />
      <section style={heroStyle}>
        <span style={chipStyle}>Advertiser console</span>
        <h1 style={headlineStyle}>Create a campaign the network cannot secretly recount.</h1>
        <p style={subheadStyle}>The public campaign id is auditable. The strategy memo is sealed with Tide `doEncrypt`, so the demo server stores ciphertext rather than buyer intent.</p>
      </section>

      {!authenticated ? (
        <section style={cardStyle}><h2>Continue with Tide first</h2><p style={mutedStyle}>Campaign receipts need a threshold-authenticated operator.</p><button style={buttonStyle} onClick={() => login()}>Continue with Tide</button></section>
      ) : (
        <section style={layoutStyle}>
          <form onSubmit={onSubmit} style={cardStyle}>
            <label style={labelStyle}>Campaign name<input name="campaignName" defaultValue="Honest Coffee Launch" style={inputStyle} /></label>
            <label style={labelStyle}>Campaign id<input name="campaignId" defaultValue="CMP-HONEST-COFFEE" style={inputStyle} /></label>
            <label style={labelStyle}>Target audience<input name="targetAudience" defaultValue="Privacy-safe coffee buyers in New York" style={inputStyle} /></label>
            <label style={labelStyle}>Spend cap<input name="spendCap" defaultValue="$48,000" style={inputStyle} /></label>
            <label style={labelStyle}>Success metric<textarea name="successMetric" defaultValue="Verified store purchases within seven days of one human impression" style={textareaStyle} /></label>
            <button type="submit" style={buttonStyle} disabled={busy}>{busy ? 'Sealing with Tide…' : 'Create campaign'}</button>
            {error && <p style={errorStyle}>{error}</p>}
          </form>

          <aside style={resultStyle}>
            <span style={chipStyle}>Visible result</span>
            <h2 style={sectionTitleStyle}>{campaign?.name || 'No campaign yet'}</h2>
            <p style={mutedStyle}>Public id: <b>{campaign?.id || 'Create one'}</b></p>
            <p style={successStyle}>{status}</p>
            {campaign?.privatePreview && <pre style={preStyle}>{campaign.privatePreview}</pre>}
          </aside>
        </section>
      )}
    </main>
  )
}

function Nav() {
  return <nav style={navStyle}><Link href="/home" style={brandStyle}><span style={markStyle}>PP</span><span><b>ProofPulse</b><small>campaign studio</small></span></Link><Link href="/receipts" style={navLinkStyle}>Next: mint receipt →</Link></nav>
}

const pageStyle: CSSProperties = { minHeight: '100vh', padding: 24, background: 'linear-gradient(135deg, #F7F3EA 0%, #E7F7F0 100%)', boxSizing: 'border-box' }
const navStyle: CSSProperties = { maxWidth: 1120, margin: '0 auto 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }
const brandStyle: CSSProperties = { display: 'flex', gap: 12, alignItems: 'center', color: '#141414', textDecoration: 'none' }
const markStyle: CSSProperties = { width: 42, height: 42, borderRadius: 14, background: '#083D35', color: '#F5B84B', display: 'grid', placeItems: 'center', fontWeight: 900 }
const navLinkStyle: CSSProperties = { color: '#083D35', fontWeight: 900, textDecoration: 'none' }
const heroStyle: CSSProperties = { maxWidth: 1120, margin: '0 auto 18px', background: '#FFFFFF', borderRadius: 24, padding: 32, boxShadow: '0 18px 50px rgba(20,20,20,0.1)' }
const chipStyle: CSSProperties = { display: 'inline-flex', borderRadius: 999, padding: '7px 11px', background: '#D8FFF1', color: '#083D35', fontSize: 12, fontWeight: 900, textTransform: 'uppercase' }
const headlineStyle: CSSProperties = { fontSize: 36, lineHeight: 1.08, letterSpacing: '-0.05em', margin: '16px 0 10px' }
const subheadStyle: CSSProperties = { color: '#485651', fontSize: 15, lineHeight: 1.55, margin: 0, maxWidth: 760 }
const layoutStyle: CSSProperties = { maxWidth: 1120, margin: '0 auto', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 18 }
const cardStyle: CSSProperties = { background: '#FFFFFF', borderRadius: 24, padding: 24, boxShadow: '0 18px 50px rgba(20,20,20,0.08)', border: '1px solid rgba(20,20,20,0.08)' }
const resultStyle: CSSProperties = { ...cardStyle, background: '#083D35', color: '#FFFFFF' }
const labelStyle: CSSProperties = { display: 'grid', gap: 7, color: '#485651', fontWeight: 800, fontSize: 14, marginBottom: 14 }
const inputStyle: CSSProperties = { border: '1px solid #D7E2DD', borderRadius: 14, padding: 12, fontSize: 15, color: '#141414' }
const textareaStyle: CSSProperties = { ...inputStyle, minHeight: 92, fontFamily: 'inherit' }
const buttonStyle: CSSProperties = { border: 0, borderRadius: 16, padding: '13px 18px', background: '#083D35', color: '#FFFFFF', fontWeight: 900, cursor: 'pointer', boxShadow: '0 14px 30px rgba(8,61,53,0.22)' }
const mutedStyle: CSSProperties = { color: '#61706A', lineHeight: 1.55 }
const successStyle: CSSProperties = { color: '#D8FFF1', lineHeight: 1.55 }
const errorStyle: CSSProperties = { color: '#B42318', fontWeight: 800 }
const preStyle: CSSProperties = { whiteSpace: 'pre-wrap', background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.14)', borderRadius: 16, padding: 14, color: '#F7F3EA', maxHeight: 240, overflow: 'auto' }
const sectionTitleStyle: CSSProperties = { fontSize: 26, letterSpacing: '-0.04em', margin: '14px 0 8px' }
