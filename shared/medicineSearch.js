export const normalize = value => String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
export function parseStrength(value) {
  const match = String(value).trim().match(/^(\d+(?:\.\d+)?)\s*(mg|mcg|µg|g)$/i)
  if (!match || Number(match[1]) <= 0 || Number(match[1]) > 100000) return null
  return Number(match[1]) + ' ' + match[2].toLowerCase().replace('µg', 'mcg')
}
export function validName(value) {
  return typeof value === 'string' && /^[a-z][a-z0-9 .'-]{0,69}$/i.test(value.trim()) && !/\b(take|dose|dosage|side effects|can i|should i|how many|overdose|child|pregnant)\b/i.test(value)
}
export function catalog(name, strength) {
  const normalized = normalize(name)
  if (!['paracetamol', 'acetaminophen', 'paracip', 'paracip 500', 'paracetamol tablet', 'paracip tablet', 'paracip 500 tablet'].includes(normalized) || strength !== '500 mg') return { products: [], use: null }
  return {
    use: { text: 'Paracetamol is used to relieve pain and reduce fever.', url: 'https://www.nhs.uk/medicines/paracetamol-for-adults/', source: 'NHS' },
    products: [
      { store: 'Tata 1mg', title: 'ParaCIP 500 Tablet', url: 'https://www.1mg.com/drugs/paracip-500mg-tablet-26689', pack: 10, brandNote: 'ParaCIP brand · paracetamol 500 mg' },
      { store: 'PharmEasy', title: 'Paracip 500 Tablet', url: 'https://pharmeasy.in/online-medicine-order/paracip-500mg-strip-of-10-tablets-6879', pack: 10, brandNote: 'ParaCIP brand · paracetamol 500 mg' }
    ],
    cached: true
  }
}
const stores = [
  { domain: '1mg.com', label: 'Tata 1mg', path: /^\/drugs\/[^/]+-\d+\/?$/ },
  { domain: 'pharmeasy.in', label: 'PharmEasy', path: /^\/online-medicine-order\/[^/]+-\d+\/?$/ },
  { domain: 'apollopharmacy.in', label: 'Apollo Pharmacy', path: /^\/(medicine|otc)\/[a-z0-9-]+\/?$/i }
]
export const retailerDomains = stores.map(s => s.domain)
function productUrl(value) {
  try {
    const url = new URL(value)
    const store = stores.find(s => (url.hostname === s.domain || url.hostname === 'www.' + s.domain) && s.path.test(url.pathname))
    if (url.protocol !== 'https:' || url.username || url.password || url.port || !store) return null
    return { url: url.origin + url.pathname, store: store.label }
  } catch { return null }
}
const escapes = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
export function matchProducts(results, name, strength) {
  const nameWords = normalize(name).split(' ').filter(w => !['tablet', 'tablets', 'tab'].includes(w))
  const [number, unit] = strength.split(' ')
  const strengthPattern = new RegExp('(?:^|[^0-9.])' + escapes(number) + '\\s*' + escapes(unit) + '(?:[^a-z]|$)', 'i')
  const out = []
  for (const result of results || []) {
    const link = productUrl(result.url)
    const title = String(result.title || '')
    const info = String(result.content || '')
    if (!link || !nameWords.length || !nameWords.every(w => normalize(title + ' ' + link.url).split(' ').includes(w))) continue
    const productText = title + ' ' + link.url.replace(/-/g, ' ')
    if (!strengthPattern.test(productText)) continue
    const listedStrengths = [...productText.matchAll(/(?:^|[^0-9.])(\d+(?:\.\d+)?)\s*(mg|mcg|g)(?=[^a-z]|$)/gi)].map(m => Number(m[1]) + ' ' + m[2].toLowerCase())
    if (listedStrengths.some(s => s !== strength)) continue
    if (!/\btablets?\b/i.test(title + ' ' + link.url.replace(/-/g, ' '))) continue
    if (/\b(sr|er|xr|cr|mr|od|dt|chewable|dispersible|extended|sustained|controlled|combination|plus|forte|syrup|capsules?)\b/i.test(title) && !nameWords.some(w => /^(sr|er|xr|cr|mr|od|dt|chewable|dispersible|extended|sustained|controlled|combination|plus|forte)$/.test(w))) continue
    if (/\d\s*\/?\s*(mg|mcg|g)\s*[+\/]/i.test(title)) continue
    const packMatch = (title + ' ' + info).match(/\b(\d{1,3})\s*(?:tablets?\b|tablet\(s\)|['’]s\b)/i)
    if (out.some(p => p.url === link.url)) continue
    out.push({ ...link, title: title.slice(0, 180), pack: packMatch ? Number(packMatch[1]) : null })
  }
  return out.slice(0, 8)
}
export function verifiedUse(results, name) {
  const words = normalize(name).split(' ').filter(w => !['tablet','tablets','tab'].includes(w))
  for (const result of results || []) {
    try {
      const url = new URL(result.url)
      const source = (url.hostname === 'www.nhs.uk' && url.pathname.startsWith('/medicines/')) ? 'NHS' : (url.hostname === 'medlineplus.gov' && url.pathname.startsWith('/druginfo/meds/')) ? 'MedlinePlus' : null
      if (!source || url.protocol !== 'https:' || url.username || url.password || !words.every(w => normalize(result.title).split(' ').includes(w))) continue
      const sentences = String(result.content || '').split(/(?<=[.!?])\s+/)
      const sentence = sentences.find(s => s.length < 210 && s.length > 12 && s.endsWith('.') && (words.every(w => normalize(s).split(' ').includes(w))) && /\b(used to|used for|helps relieve|treats)\b/i.test(s) && !/\b(take|dose|dosage|daily|children|child|pregnant|mg|mcg|grams|hours|side effects|not|avoid|overdose|recommend|safe)\b|\d|https?:|[<>]/i.test(s))
      if (sentence) return { text: sentence.trim(), source, url: url.origin + url.pathname }
    } catch {}
  }
  return null
}
