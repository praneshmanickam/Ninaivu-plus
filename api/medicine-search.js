import { catalog, matchProducts, orderProducts, parseStrength, retailerDomains, retailerUse, validName, verifiedUse } from '../shared/medicineSearch.js'

const calls = new Map()
const cache = new Map()
const respond = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })
async function search(query, domains, key) {
  const response = await fetch('https://api.tavily.com/search', {
    method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, search_depth: 'basic', include_domains: domains, max_results: 12, include_answer: false }),
    signal: AbortSignal.timeout(16000)
  })
  if (!response.ok) throw new Error('Search unavailable')
  const data = await response.json()
  return Array.isArray(data.results) ? data.results : []
}
function permitted(request, now) {
  for (const [k, v] of calls) if (v.expires <= now) calls.delete(k)
  const id = request.headers.get('x-vercel-forwarded-for')?.split(',')[0].trim().slice(0, 80) || 'unknown'
  const current = calls.get('client:' + id) || { count: 0, expires: now + 60000 }
  const total = calls.get('global') || { count: 0, expires: now + 60000 }
  if (current.count >= 3 || total.count >= 12) return false
  calls.set('client:' + id, { ...current, count: current.count + 1 })
  calls.set('global', { ...total, count: total.count + 1 })
  return true
}
export default {
  async fetch(request) {
    if (request.method !== 'POST') return respond({ error: 'Method not allowed' }, 405)
    if (request.headers.get('sec-fetch-site') === 'cross-site') return respond({ error: 'Use the Ninaivu+ shop' }, 403)
    let input
    try {
      const raw = await request.text()
      if (raw.length > 1024) return respond({ error: 'Request too large' }, 413)
      input = JSON.parse(raw)
    } catch { return respond({ error: 'Invalid request' }, 400) }
    const strength = parseStrength(input?.strength)
    const quantity = input?.quantity
    if (!validName(input?.name) || !strength || !Number.isInteger(quantity) || quantity < 1 || quantity > 999) return respond({ error: 'Enter a tablet name, printed strength and purchase quantity.' }, 400)
    const name = input.name.trim()
    const fallback = catalog(name, strength)
    fallback.products = orderProducts(fallback.products, quantity)
    const key = process.env.TAVILY_API_KEY
    if (!key) return respond({ ...fallback, status: 'setup' })
    const now = Date.now()
    for (const [k, v] of cache) if (v.expires <= now) cache.delete(k)
    const cacheKey = name.toLowerCase() + '|' + strength
    const existing = cache.get(cacheKey)
    if (existing) return respond({ ...existing.data, products: orderProducts(existing.data.products, quantity) })
    if (!permitted(request, now)) return respond({ ...fallback, status: 'limit' })
    const query = name + ' ' + strength + ' tablet India medicine product salt content'
    const searches = await Promise.allSettled([
      search(query, [retailerDomains[0]], key),
      search(query, retailerDomains.slice(1), key),
      fallback.use ? Promise.resolve([]) : search(name + ' medicine general uses', ['nhs.uk', 'medlineplus.gov'], key)
    ])
    const values = searches.map(s => s.status === 'fulfilled' ? s.value : [])
    if (searches.slice(0, 2).every(s => s.status === 'rejected')) return respond({ ...fallback, status: 'unavailable' })
    const matches = matchProducts([...values[0], ...values[1]], name, strength)
    const use = fallback.use || verifiedUse(values[2], name) || retailerUse(matches, name)
    const liveUrls = new Set(matches.map(p => p.url))
    const products = [...matches.map(({ evidence, composition, ...product }) => product), ...fallback.products.filter(p => !liveUrls.has(p.url))]
    const data = { products, use, cached: products.some(p => p.cached), status: 'searched' }
    if (cache.size >= 100) cache.delete(cache.keys().next().value)
    cache.set(cacheKey, { data, expires: now + 10 * 60000 })
    return respond({ ...data, products: orderProducts(products, quantity) })
  }
}
