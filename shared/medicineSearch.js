import { medicineCatalog } from './medicineCatalog.js'

export const normalize = value => String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const unitPattern = 'mcg|µg|μg|ug|mg|gm|g|iu|units?'
const dosePattern = '(?:\\d+(?:\\.\\d+)?|\\.\\d+)\\s*(?:' + unitPattern + ')'
const doseRegex = () => new RegExp('(?<![a-z0-9.])(' + dosePattern + ')(?![a-z])', 'gi')
const unitRegex = new RegExp('^((?:\\d+(?:\\.\\d+)?|\\.\\d+))\\s*(' + unitPattern + ')$', 'i')
const normalizeUnit = value => value.toLowerCase().replace(/^(µg|μg|ug)$/, 'mcg').replace(/^gm$/, 'g').replace(/^units?$/, 'iu')
export function parseStrength(value) {
  if (typeof value !== 'string') return null
  const pieces = value.trim().split(/\s*[+\/]\s*/)
  if (pieces.length > 4) return null
  const parsed = pieces.map(piece => {
    const match = piece.match(unitRegex)
    const amount = Number(match?.[1])
    return match && amount > 0 && amount <= 10000000 ? amount + ' ' + normalizeUnit(match[2]) : null
  })
  return parsed.every(Boolean) ? parsed.join(' + ') : null
}
const doseKey = value => {
  const [amount, unit] = value.split(' ')
  return unit === 'iu' ? Number(amount) + ' iu' : Number((Number(amount) * ({ mcg: 1, mg: 1000, g: 1000000 }[unit] || 0)).toPrecision(12)) + ' mcg'
}
const strengthKeys = strength => (parseStrength(strength) || '').split(' + ').filter(Boolean).map(doseKey).sort()
const sameStrength = (a, b) => a.length === b.length && a.every((value, index) => value === b[index])
const textStrengths = value => [...String(value || '').matchAll(doseRegex())].map(m => parseStrength(m[1])).filter(Boolean).map(doseKey)
const standardName = value => normalize(String(value || '').replace(doseRegex(), ' ').replace(/\b(?:sustained release|extended release|controlled release|delayed release|modified release)\b/gi, v => ({'sustained release':'sr','extended release':'er','controlled release':'cr','delayed release':'dr','modified release':'mr'})[v.toLowerCase()]).replace(/\b(?:strip|bottle|pack)\s+of\s+\d+\s+tablets?\b/gi,' ').replace(/\b(?:tablet\(s\)|tablets?|tabs?|oral|pack|strip|bottle|of)\b/gi,' ')).split(' ').filter(w => w && !/^\d+$/.test(w)).join(' ')
const releaseWords = /\b(sr|er|xr|xl|cr|mr|pr|dr|dt|od|retard|chewable|dispersible|effervescent|sublingual|enteric|coated|sustained|extended|controlled|modified|delayed)\b/i

export function validName(value) {
  return typeof value === 'string' && /^[a-z][a-z0-9 .'+/()\-]{0,89}$/i.test(value.trim()) && !/\b(take|dose|dosage|side effects|can i|should i|how many|overdose|child|pregnant)\b/i.test(value) && Boolean(standardName(value))
}
function numberTokens(value) {
  return normalize(String(value).replace(doseRegex(), m => m.replace(/[^0-9.]/g, ' '))).split(' ').filter(w => /^\d+$/.test(w)).map(Number)
}
function nameNumberMatches(name, candidate) {
  const requested = numberTokens(name)
  if (!requested.length) return true
  const actual = numberTokens(candidate)
  return requested.every(n => actual.includes(n))
}
export function catalog(name, strength) {
  const requested = standardName(name)
  const wanted = strengthKeys(strength)
  const candidates = medicineCatalog.filter(item => sameStrength(wanted, strengthKeys(item.strength)) && (standardName(item.brand) === requested || item.generic.some(g => standardName(g) === requested)))
  const products = candidates.flatMap(item => item.products.filter(p => nameNumberMatches(name, p.title + ' ' + item.strength)).map(p => ({
    ...p,
    brandNote: item.brand + ' · ' + item.generic[0] + ' ' + item.strength,
    prescriptionCheck: true
  })))
  return { products, use: products.length ? candidates[0]?.use || null : null, cached: Boolean(products.length) }
}
const stores = [
  { domain: '1mg.com', label: 'Tata 1mg', path: /^\/drugs\/[a-z0-9-]+-\d+\/?$/i },
  { domain: 'pharmeasy.in', label: 'PharmEasy', path: /^\/online-medicine-order\/[a-z0-9-]+-\d+\/?$/i },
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
function cleanTitle(title) {
  return String(title || '').replace(/^\s*(buy|order)\s+/i, '').split(/\s+online\b|\s*[:|–—]\s*|\s+-\s+(?:uses|price|buy|order)/i)[0].replace(/\s*\(\d+\)\s*$/, '').trim()
}
function getComposition(info) {
  const lines = String(info || '').split(/\n+/).map(line => line.trim()).slice(0, 18)
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index]
    if (/\b(substitutes?|alternate|alternative)\b/i.test(line)) break
    const label = /(?:^|\b)(?:salt content|composition|active ingredient(?:s)?|contains)\s*[:|]?\s*/i.exec(line)
    const candidate = label ? (line.slice(label.index + label[0].length) || lines[index + 1] || '') : index < 5 && /^[A-Za-z][A-Za-z /-]{1,75}\s*\(\s*\d/i.test(line) ? line : ''
    if (!candidate) continue
    const safe = candidate.split(/marketer|manufacturer|\buses\b|\bside effects\b|\bprice\b|\bprescription\b|\bimage\b|\.{2,}/i)[0].slice(0, 230)
    const ingredients = [...safe.matchAll(new RegExp('([a-z][a-z /-]{1,70}?)\\s*\\(\\s*(' + dosePattern + ')\\s*\\)', 'gi'))].map(m => ({ name: m[1].trim(), strength: doseKey(parseStrength(m[2])) }))
    if (ingredients.length && ingredients.length === textStrengths(safe).length) return ingredients
  }
  return []
}
function getPack(title, info) {
  const productInfo = String(info || '').split(/\b(?:substitutes?|alternatives?)\b/i)[0].slice(0, 600)
  const pattern = /\b(?:strip|bottle|pack)\s+of\s+(\d{1,4})\s+tablets?|\b(\d{1,4})\s+tablet(?:\(s\)|s?)\s+in\s+(?:strip|bottle|pack)/i
  const match = title.match(pattern) || productInfo.match(pattern)
  return match ? Number(match[1] || match[2]) : null
}
export function matchProducts(results, name, strength) {
  const identity = standardName(name)
  const wanted = strengthKeys(strength)
  if (!identity || !wanted.length) return []
  const out = []
  for (const result of results || []) {
    const link = productUrl(result?.url)
    const title = cleanTitle(result?.title)
    const info = String(result?.content || '')
    if (!link || !title || !/\b(?:tablet|tablets|tab)\b/i.test(title)) continue
    if (/\b(capsule|syrup|injection|solution|suspension|cream|drops|gel|spray|inhaler|powder)\b/i.test(title)) continue
    if (/\b(sold out|out of stock|currently unavailable)\b/i.test(info.slice(0, 400))) continue
    const productIdentity = standardName(title)
    const brandMatch = identity === productIdentity && nameNumberMatches(name, title + ' ' + strength)
    const ingredients = getComposition(info)
    const compoundMatch = ingredients.length === 1 && standardName(ingredients[0].name) === identity && !releaseWords.test(title) && !releaseWords.test(name)
    if (!brandMatch && !compoundMatch) continue
    const pathName = new URL(link.url).pathname.split('/').pop().replace(/-\d+$/, '').replace(/-/g, ' ')
    const titleStrength = [...new Set([...textStrengths(title), ...textStrengths(pathName)])].sort()
    const compositionStrength = ingredients.map(x => x.strength).sort()
    if (compositionStrength.length && !sameStrength(wanted, compositionStrength)) continue
    if (wanted.length > 1 && !sameStrength(wanted, compositionStrength)) continue
    if (wanted.length === 1 && (titleStrength.some(x => x !== wanted[0]) || !(titleStrength.includes(wanted[0]) || sameStrength(wanted, compositionStrength)))) continue
    if (out.some(p => p.url === link.url)) continue
    const composition = ingredients.map(x => x.name).join(' + ')
    out.push({ ...link, title: title.slice(0, 180), pack: getPack(title, info), brandNote: compoundMatch && !brandMatch ? 'Brand listing containing ' + name + ' · ' + strength : composition ? composition + ' · ' + strength : 'Listed strength: ' + strength, cached: false, evidence: info.slice(0, 1800), composition })
  }
  return out.slice(0, 12)
}
function generalSentence(content, identities) {
  const sentences = String(content || '').split(/(?<=[.!?])\s+|\n+/)
  return sentences.find(s => s.length >= 14 && s.length <= 200 && s.endsWith('.') && identities.some(identity => {
    const words = identity.split(' ').filter(Boolean)
    return words.length && words.every(w => normalize(s).split(' ').includes(w))
  }) && /\b(used to|used for|helps relieve|helps treat|treats|is prescribed for)\b/i.test(s) && !/\b(take|dose|dosage|daily|children|child|pregnant|mg|mcg|grams|hours|side effects|not|avoid|overdose|recommend|safe|you|your)\b|\d|https?:|[<>]/i.test(s))
}
export function verifiedUse(results, name) {
  const identity = standardName(name)
  for (const result of results || []) {
    try {
      const url = new URL(result.url)
      const source = (url.hostname === 'www.nhs.uk' && url.pathname.startsWith('/medicines/')) ? 'NHS' : (['medlineplus.gov','www.medlineplus.gov'].includes(url.hostname) && url.pathname.startsWith('/druginfo/meds/')) ? 'MedlinePlus' : null
      if (!source || url.protocol !== 'https:' || url.username || url.password || !identity.split(' ').every(w => normalize(result.title).split(' ').includes(w))) continue
      const sentence = generalSentence(result.content, [identity])
      if (sentence) return { text: sentence.trim(), source, url: url.origin + url.pathname }
    } catch {}
  }
  return null
}
export function retailerUse(products, name) {
  for (const product of products) {
    const identities = [standardName(product.title), standardName(product.composition)].filter(Boolean)
    const sentence = generalSentence(product.evidence, identities)
    if (sentence) return { text: sentence.trim(), source: product.store + ' medicine information', url: product.url }
  }
  return null
}
export function orderProducts(products, quantity) {
  const unique = [...new Map(products.map(p => [p.url, p])).values()]
  return unique.sort((a,b) => Number(a.cached) - Number(b.cached) || Number(b.pack === quantity) - Number(a.pack === quantity) || (a.pack ? Math.abs(a.pack - quantity) : 9999) - (b.pack ? Math.abs(b.pack - quantity) : 9999)).slice(0, 10)
}
