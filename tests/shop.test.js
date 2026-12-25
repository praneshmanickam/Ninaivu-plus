import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog, matchProducts, parseStrength, verifiedUse, orderProducts } from '../shared/medicineSearch.js'
import endpoint from '../api/medicine-search.js'

test('printed strengths include combinations, different units, and reject missing units', () => {
  assert.equal(parseStrength('500mg'), '500 mg')
  assert.equal(parseStrength('500'), null)
  assert.equal(parseStrength('500 mg + 125 mg'), '500 mg + 125 mg')
  assert.equal(parseStrength('50μg'), '50 mcg')
  assert.equal(parseStrength('0.5 g'), '0.5 g')
  assert.equal(parseStrength('1000 IU'), '1000 iu')
  assert.equal(parseStrength('500/125 mg'), null)
})
test('verified saved examples cover different brands, generic names, strengths and categories', () => {
  for (const [name, strength] of [['paracetamol','500 mg'],['Dolo 650','650 mg'],['paracetamol','650 mg'],['cetirizine','10 mg'],['Glycomet','500 mg'],['metformin','500 mg'],['Amlong','5 mg'],['Atorva','10 mg'],['Pantocid','40 mg'],['Thyronorm','50 mcg'],['Brufen','400 mg'],['Telma','40 mg'],['Augmentin 625 Duo','500 mg + 125 mg']]) {
    const data = catalog(name, strength)
    assert.ok(data.products.length > 0, name)
    assert.ok(data.use?.url, name + ' use')
    assert.ok(data.products.every(p => p.url.startsWith('https://') && p.cached), name)
  }
  assert.equal(catalog('Dolo 650','500 mg').products.length, 0)
  assert.equal(catalog('Glycomet SR','500 mg').products.length, 0)
  assert.equal(catalog('another brand','500 mg').products.length, 0)
})
test('matches arbitrary tablet names instead of a hardcoded list', () => {
  const correct = { title: 'Buy Example 500 mg Tablet Online: Price, Uses', url: 'https://www.1mg.com/drugs/example-500mg-tablet-123', content: '10 tablets in strip' }
  const results = matchProducts([
    correct,
    { ...correct, url: 'https://www.1mg.com/search/all?q=example' },
    { ...correct, url: 'https://1mg.com.evil.test/drugs/example-500mg-tablet-123' },
    { ...correct, title: 'Example 650 mg Tablet', url: 'https://www.1mg.com/drugs/example-650mg-tablet-123' },
    { ...correct, title: 'Example Plus 500 mg Tablet', url: 'https://www.1mg.com/drugs/example-plus-500mg-tablet-123' },
    { ...correct, title: 'Example SR 500 mg Tablet', url: 'https://www.1mg.com/drugs/example-sr-500mg-tablet-123' },
    { ...correct, title: 'Other 500 mg Tablet', url: 'https://www.1mg.com/drugs/other-500mg-tablet-123' }
  ], 'Example', '500 mg')
  assert.equal(results.length, 1)
  assert.equal(results[0].pack, 10)
  assert.equal(matchProducts([correct], 'Example', '0.5 g').length, 1)
  assert.equal(matchProducts([correct], 'Example 650', '500 mg').length, 0)
})
test('strength from explicit composition, no false pack count, generic listing needs exact ingredient', () => {
  const result = { title: 'Buy Newbrand Tablet Online: Price', url: 'https://www.1mg.com/drugs/newbrand-tablet-987', content: 'Contains Exampledrug (10mg)\nMarketer Example' }
  assert.equal(matchProducts([result], 'Newbrand', '10 mg').length, 1)
  assert.equal(matchProducts([result], 'Exampledrug', '10 mg').length, 1)
  assert.equal(matchProducts([result], 'Exampledrug', '20 mg').length, 0)
  assert.equal(matchProducts([{ ...result, title:'Newbrand SR Tablet' }], 'Exampledrug', '10 mg').length, 0)
  const misleading = { ...result, title: 'Newbrand 10 Tablet' }
  assert.equal(matchProducts([misleading], 'Newbrand', '10 mg')[0].pack, null)
})
test('combination medicine must match all component strengths and reject an extra ingredient', () => {
  const result = { title: 'Buy Example Duo 625 Tablet Online: Price', url: 'https://pharmeasy.in/online-medicine-order/example-duo-625mg-strip-of-10-tablets-987', content: 'Salt Content | Ingredientone (500.0 Mg) + Ingredienttwo (125.0 Mg)\n10 Tablet(s) in Strip' }
  assert.equal(matchProducts([result], 'Example Duo', '500 mg + 125 mg').length, 1)
  assert.equal(matchProducts([result], 'Example Duo', '500 mg').length, 0)
  assert.equal(matchProducts([result], 'Example Duo', '500 mg + 250 mg').length, 0)
})
test('general use comes only from approved source and excludes dose guidance', () => {
  const result = { title: 'Example medicine', url: 'https://www.nhs.uk/medicines/example/', content: 'Example is used to treat pain.' }
  assert.equal(verifiedUse([result], 'Example').source, 'NHS')
  assert.equal(verifiedUse([{ ...result, content: 'Example is used to treat pain. Take 4 tablets.' }], 'Example').text, 'Example is used to treat pain.')
  assert.equal(verifiedUse([{ ...result, url: 'https://fake.example/medicines/example/' }], 'Example'), null)
})
test('server validates inputs, uses saved catalog without key and supports new medicines with only search key', async () => {
  const saved = process.env.TAVILY_API_KEY
  const originalFetch = globalThis.fetch
  delete process.env.TAVILY_API_KEY
  try {
    const request = body => new Request('https://example.test/api/medicine-search', { method: 'POST', body: JSON.stringify(body) })
    assert.equal((await endpoint.fetch(request({ name: 'Dolo', strength: '650 mg', quantity: -1 }))).status, 400)
    const fallback = await (await endpoint.fetch(request({ name: 'Dolo', strength: '650 mg', quantity: 15 }))).json()
    assert.equal(fallback.products.length, 2)
    assert.equal(fallback.status, 'setup')
    assert.equal((await (await endpoint.fetch(request({ name: 'Unknown tablet', strength: '5 mg', quantity: 10 }))).json()).products.length, 0)
    process.env.TAVILY_API_KEY = 'test-only-not-a-real-key'
    const queries = []
    globalThis.fetch = async (url, options) => {
      assert.equal(url, 'https://api.tavily.com/search')
      const body = JSON.parse(options.body)
      queries.push(body)
      const result = body.include_domains.includes('nhs.uk')
        ? { title: 'Mockdrug medicine', url: 'https://www.nhs.uk/medicines/mockdrug/', content: 'Mockdrug is used to treat pain.' }
        : body.include_domains.includes('1mg.com')
          ? { title:'Mockdrug 25mg Tablet', url:'https://www.1mg.com/drugs/mockdrug-25mg-tablet-123456', content:'Strip of 10 tablets' }
          : { title:'Mockdrug 25mg Tablet', url:'https://pharmeasy.in/online-medicine-order/mockdrug-25mg-strip-of-15-tablets-123456', content:'15 tablets in strip' }
      return new Response(JSON.stringify({results:[result]}), { status:200 })
    }
    const response = await endpoint.fetch(request({ name: 'Mockdrug', strength: '25 mg', quantity: 15 }))
    const data = await response.json()
    assert.equal(data.status, 'searched')
    assert.equal(data.products.length, 2)
    assert.equal(data.products[0].pack, 15)
    assert.equal(data.use.source,'NHS')
    assert.equal(queries.length, 3)
    assert.equal(queries.filter(q => q.query.includes('Mockdrug')).length, 3)
    assert.equal(orderProducts(data.products,10)[0].pack,10)
  } finally {
    if (saved !== undefined) process.env.TAVILY_API_KEY = saved
    else delete process.env.TAVILY_API_KEY
    globalThis.fetch = originalFetch
  }
})
