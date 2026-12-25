import { catalog, matchProducts, parseStrength, retailerDomains, validName, verifiedUse } from '../shared/medicineSearch.js'

const calls = new Map()
const respond = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })
async function search(query, domains, key) {
  const response = await fetch('https://api.tavily.com/search', {
    method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, search_depth: 'basic', include_domains: domains, max_results: 8, include_answer: false }),
    signal: AbortSignal.timeout(18000)
  })
  if (!response.ok) throw new Error('Search unavailable')
  const data = await response.json()
  return Array.isArray(data.results) ? data.results : []
}
export default {
  async fetch(request) {
    if (request.method !== 'POST') return respond({ error: 'Method not allowed' }, 405)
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
    const key = process.env.TAVILY_API_KEY
    const url = process.env.VITE_SUPABASE_URL
    const publicKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_ANON_KEY
    if (!key || !url || !publicKey) return respond({ ...fallback, status: 'setup' })
    const token = request.headers.get('authorization')
    if (!token?.startsWith('Bearer ')) return respond({ ...fallback, status: 'signin' })
    let id
    try {
      const auth = await fetch(url.replace(/\/$/, '') + '/auth/v1/user', { headers: { apikey: publicKey, Authorization: token }, signal: AbortSignal.timeout(8000) })
      if (!auth.ok) return respond({ ...fallback, status: 'signin' })
      id = (await auth.json()).id
      if (!id) return respond({ ...fallback, status: 'signin' })
    } catch { return respond({ ...fallback, status: 'unavailable' }) }
    const now = Date.now()
    for (const [k, v] of calls) if (v.expires < now) calls.delete(k)
    const current = calls.get(id) || { count: 0, expires: now + 60000 }
    if (current.count >= 3) return respond({ ...fallback, status: 'limit' })
    calls.set(id, { ...current, count: current.count + 1 })
    try {
      const [items, facts] = await Promise.all([
        search(name + ' ' + strength + ' tablet buy India product listing ' + quantity + ' tablets', retailerDomains, key),
        fallback.use ? Promise.resolve([]) : search(name + ' medicine what it is used for', ['nhs.uk', 'medlineplus.gov'], key).catch(() => [])
      ])
      const products = matchProducts(items, name, strength)
      const use = fallback.use || verifiedUse(facts, name)
      return respond({ products: products.length ? products : fallback.products, use, cached: !products.length && Boolean(fallback.products.length), status: 'searched' })
    } catch { return respond({ ...fallback, status: 'unavailable' }) }
  }
}
