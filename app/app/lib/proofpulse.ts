export type Campaign = {
  id: string
  name: string
  audience: string
  spendCap: string
  successMetric: string
  privateCiphertext?: string
  privatePreview?: string
  createdAt: string
}

export type Receipt = {
  id: string
  campaignId: string
  type: 'impression'
  placement: string
  inventorySource: string
  publicPseudonym: string
  privateCiphertext: string
  privatePreview: string
  createdAt: string
}

export type Conversion = {
  id: string
  campaignId: string
  receiptId: string
  orderReference: string
  orderValue: string
  publicPseudonym: string
  privateCiphertext: string
  privatePreview: string
  createdAt: string
}

export type ProofPulseStore = {
  campaigns: Campaign[]
  receipts: Receipt[]
  conversions: Conversion[]
}

const STORE_KEY = 'proofpulse:v1'

const seedCampaign: Campaign = {
  id: 'CMP-HONEST-COFFEE',
  name: 'Honest Coffee Launch',
  audience: 'Adults 25-44 in New York who opted into privacy-safe ad measurement',
  spendCap: '$48,000',
  successMetric: 'Verified store purchases within seven days',
  createdAt: '2026-06-04T09:00:00.000Z',
}

export function normalizeCampaignId(value: string): string {
  const cleaned = value.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '-')
  return cleaned || seedCampaign.id
}

export function readStore(): ProofPulseStore {
  if (typeof window === 'undefined') return { campaigns: [seedCampaign], receipts: [], conversions: [] }
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORE_KEY) || '{}') as Partial<ProofPulseStore>
    const campaigns = parsed.campaigns?.length ? parsed.campaigns : [seedCampaign]
    return { campaigns, receipts: parsed.receipts || [], conversions: parsed.conversions || [] }
  } catch {
    return { campaigns: [seedCampaign], receipts: [], conversions: [] }
  }
}

export function writeStore(store: ProofPulseStore): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(STORE_KEY, JSON.stringify(store))
  window.dispatchEvent(new Event('proofpulse-store'))
}

export function upsertCampaign(campaign: Campaign): ProofPulseStore {
  const store = readStore()
  const campaigns = [campaign, ...store.campaigns.filter((item) => item.id !== campaign.id)]
  const next = { ...store, campaigns }
  writeStore(next)
  return next
}

export function addReceiptUnique(receipt: Receipt): { store: ProofPulseStore; duplicate: boolean } {
  const store = readStore()
  const duplicate = store.receipts.some((item) => item.id === receipt.id)
  const next = duplicate ? store : { ...store, receipts: [receipt, ...store.receipts] }
  writeStore(next)
  return { store: next, duplicate }
}

export function addConversionUnique(conversion: Conversion): { store: ProofPulseStore; duplicate: boolean } {
  const store = readStore()
  const duplicate = store.conversions.some((item) => item.id === conversion.id)
  const next = duplicate ? store : { ...store, conversions: [conversion, ...store.conversions] }
  writeStore(next)
  return { store: next, duplicate }
}

export function campaignCounts(campaignId: string) {
  const id = normalizeCampaignId(campaignId)
  const store = readStore()
  return {
    campaign: store.campaigns.find((item) => item.id === id),
    impressions: store.receipts.filter((item) => item.campaignId === id).length,
    conversions: store.conversions.filter((item) => item.campaignId === id).length,
    receipts: store.receipts.filter((item) => item.campaignId === id),
    conversionRows: store.conversions.filter((item) => item.campaignId === id),
  }
}

export async function hashText(value: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
    return Array.from(new Uint8Array(bytes)).map((byte) => byte.toString(16).padStart(2, '0')).join('').slice(0, 18).toUpperCase()
  }
  let hash = 0
  for (let i = 0; i < value.length; i += 1) hash = (hash * 31 + value.charCodeAt(i)) >>> 0
  return `FALLBACK-${hash.toString(16).toUpperCase()}`
}

export function decodeTideResult(value: unknown): string {
  if (value instanceof Uint8Array) return new TextDecoder().decode(value)
  return String(value ?? '')
}

export function shortId(id: string): string {
  return id.length > 14 ? `${id.slice(0, 6)}…${id.slice(-6)}` : id
}

export const TAG = 'message'
