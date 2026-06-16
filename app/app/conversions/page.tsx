'use client'

import Link from 'next/link'
import { useTideCloak } from '@tidecloak/nextjs'
import { useState, type CSSProperties, type FormEvent } from 'react'
import { addConversionUnique, decodeTideResult, hashText, normalizeCampaignId, readStore, shortId, TAG, type Conversion } from '../lib/proofpulse'

export default function ConversionsPage() {
  const { authenticated, login, token, doEncrypt, doDecrypt } = useTideCloak()
  const store = readStore()
  const latestReceipt = store.receipts[0]
  const [conversion, setConversion] = useState<Conversion | null>(() => store.conversions[0] || null)
  const [count, setCount] = useState(() => store.conversions.length)
  const [status, setStatus] = useState('Ready to link a purchase without exposing the buyer.')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function verifiedViewer() {
    const response = await fetch('/api/protected', { headers: { Authorization: `Bearer ${token}` } })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'Tide token verification failed')
    return data.vuid || data.userkey || 'verified-viewer'
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const form = new FormData(event.currentTarget)
    const campaignId = normalizeCampaignId(String(form.get('campaignId') || ''))
    const receiptId = String(form.get('impressionReceiptId') || latestReceipt?.id || 'receipt-supplied-at-checkout')
    const orderReference = String(form.get('orderReference') || '')
    const orderValue = String(form.get('orderValue') || '')

    try {
      const vuid = await verifiedViewer()
      const id = await hashText(`conversion:${campaignId}:${vuid}:${orderReference}`)
      const publicPseudonym = await hashText(`buyer:${vuid}`)
      const payload = { campaignId, receiptId, orderReference, orderValue, anonymousBuyer: publicPseudonym, uniquenessKey: id, convertedAt: new Date().toISOString() }
      const [ciphertext] = await doEncrypt([{ data: JSON.stringify(payload), tags: [TAG] }])
      const [plaintext] = await doDecrypt([{ encrypted: String(ciphertext), tags: [TAG] }])
      const nextConversion: Conversion = { id, campaignId, receiptId, orderReference, orderValue, publicPseudonym, privateCiphertext: String(ciphertext), privatePreview: decodeTideResult(plaintext), createdAt: payload.convertedAt }
      const { store: nextStore, duplicate } = addConversionUnique(nextConversion)
      setConversion(nextConversion)
      setCount(nextStore.conversions.length)
      setStatus(duplicate ? 'Duplicate conversion suppressed: the same Tide-authenticated buyer already produced this outcome.' : 'Conversion accepted: outcome count increased and private purchase evidence stayed encrypted.')
    } catch (err: any) {
      setError(err?.message || 'Could not prove conversion')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main style={pageStyle}>
      <Nav />
      <section style={heroStyle}>
        <span style={chipStyle}>Outcome proof</span>
        <h1 style={headlineStyle}>Attach purchase lift without surveillance pixels.</h1>
        <p style={subheadStyle}>A checkout can submit a receipt reference and a Tide-verified buyer session. ProofPulse dedupes the buyer and keeps order details sealed to the user.</p>
      </section>

      {!authenticated ? <section style={cardStyle}><h2>Continue with Tide first</h2><button style={buttonStyle} onClick={() => login()}>Continue with Tide</button></section> : (
        <section style={layoutStyle}>
          <form onSubmit={onSubmit} style={cardStyle}>
            <label style={labelStyle}>Campaign id<input name="campaignId" defaultValue={latestReceipt?.campaignId || 'CMP-HONEST-COFFEE'} style={inputStyle} /></label>
            <label style={labelStyle}>Impression receipt id<input name="impressionReceiptId" defaultValue={latestReceipt?.id || 'PASTE-RECEIPT-ID'} style={inputStyle} /></label>
            <label style={labelStyle}>Order reference<input name="orderReference" defaultValue="ORDER-7781-COFFEE" style={inputStyle} /></label>
            <label style={labelStyle}>Order value<input name="orderValue" defaultValue="$42.80" style={inputStyle} /></label>
            <button type="submit" style={buttonStyle} disabled={busy}>{busy ? 'Proving conversion…' : 'Submit conversion proof'}</button>
            {error && <p style={errorStyle}>{error}</p>}
          </form>

          <aside style={resultStyle}>
            <span style={chipStyle}>Visible result</span>
            <h2 style={sectionTitleStyle}>Public conversions: {count}</h2>
            <p style={successStyle}>{status}</p>
            {conversion && <div style={proofBoxStyle}><b>Conversion #{shortId(conversion.id)}</b><span>Campaign {conversion.campaignId}</span><span>Receipt {shortId(conversion.receiptId)}</span><span>Value {conversion.orderValue}</span></div>}
            {conversion?.privatePreview && <pre style={preStyle}>{conversion.privatePreview}</pre>}
          </aside>
        </section>
      )}
    </main>
  )
}

function Nav() {
  return <nav style={navStyle}><Link href="/home" style={brandStyle}><span style={markStyle}>PP</span><span><b>ProofPulse</b><small>conversion proof</small></span></Link><Link href="/audit" style={navLinkStyle}>Next: public audit →</Link></nav>
}

const pageStyle: CSSProperties = { minHeight: '100vh', padding: 24, background: 'linear-gradient(135deg, #F7F3EA 0%, #E7F7F0 100%)', boxSizing: 'border-box' }
const navStyle: CSSProperties = { maxWidth: 1120, margin: '0 auto 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }
const brandStyle: CSSProperties = { display: 'flex', gap: 12, alignItems: 'center', color: '#141414', textDecoration: 'none' }
const markStyle: CSSProperties = { width: 42, height: 42, borderRadius: 14, background: '#083D35', color: '#F5B84B', display: 'grid', placeItems: 'center', fontWeight: 900 }
const navLinkStyle: CSSProperties = { color: '#083D35', fontWeight: 900, textDecoration: 'none' }
const heroStyle: CSSProperties = { maxWidth: 1120, margin: '0 auto 18px', background: '#FFFFFF', borderRadius: 24, padding: 32, boxShadow: '0 18px 50px rgba(20,20,20,0.1)' }
const chipStyle: CSSProperties = { display: 'inline-flex', borderRadius: 999, padding: '7px 11px', background: '#D8FFF1', color: '#083D35', fontSize: 12, fontWeight: 900, textTransform: 'uppercase' }
const headlineStyle: CSSProperties = { fontSize: 36, lineHeight: 1.08, letterSpacing: '-0.05em', margin: '16px 0 10px' }
const subheadStyle: CSSProperties = { color: '#485651', fontSize: 15, lineHeight: 1.55, margin: 0, maxWidth: 780 }
const layoutStyle: CSSProperties = { maxWidth: 1120, margin: '0 auto', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 18 }
const cardStyle: CSSProperties = { background: '#FFFFFF', borderRadius: 24, padding: 24, boxShadow: '0 18px 50px rgba(20,20,20,0.08)', border: '1px solid rgba(20,20,20,0.08)' }
const resultStyle: CSSProperties = { ...cardStyle, background: '#083D35', color: '#FFFFFF' }
const labelStyle: CSSProperties = { display: 'grid', gap: 7, color: '#485651', fontWeight: 800, fontSize: 14, marginBottom: 14 }
const inputStyle: CSSProperties = { border: '1px solid #D7E2DD', borderRadius: 14, padding: 12, fontSize: 15, color: '#141414' }
const buttonStyle: CSSProperties = { border: 0, borderRadius: 16, padding: '13px 18px', background: '#083D35', color: '#FFFFFF', fontWeight: 900, cursor: 'pointer', boxShadow: '0 14px 30px rgba(8,61,53,0.22)' }
const successStyle: CSSProperties = { color: '#D8FFF1', lineHeight: 1.55 }
const errorStyle: CSSProperties = { color: '#B42318', fontWeight: 800 }
const proofBoxStyle: CSSProperties = { display: 'grid', gap: 6, background: '#FFFFFF', color: '#083D35', borderRadius: 16, padding: 16, margin: '14px 0' }
const preStyle: CSSProperties = { whiteSpace: 'pre-wrap', background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.14)', borderRadius: 16, padding: 14, color: '#F7F3EA', maxHeight: 220, overflow: 'auto' }
const sectionTitleStyle: CSSProperties = { fontSize: 28, letterSpacing: '-0.04em', margin: '14px 0 8px' }
