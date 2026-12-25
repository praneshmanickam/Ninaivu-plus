import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog, matchProducts, parseStrength, verifiedUse } from '../shared/medicineSearch.js'
import endpoint from '../api/medicine-search.js'

test('exact strength and known product links', () => {
  assert.equal(parseStrength('500mg'), '500 mg')
  assert.equal(parseStrength('500'), null)
  assert.equal(parseStrength('500 mg + 20 mg'), null)
  assert.equal(catalog('paracetamol', '500 mg').products.length, 2)
  assert.equal(catalog('paracetamol', '650 mg').products.length, 0)
  assert.equal(catalog('another brand', '500 mg').products.length, 0)
})
test('only matching direct product pages', () => {
  const correct = { title: 'Example 500 mg Tablet', url: 'https://www.1mg.com/drugs/example-500mg-tablet-123', content: '10 tablets in strip' }
  const results = matchProducts([
    correct,
    { ...correct, url: 'https://www.1mg.com/search/all?q=example' },
    { ...correct, url: 'https://1mg.com.evil.test/drugs/example-500mg-tablet-123' },
    { ...correct, title: 'Example 650 mg Tablet', url: 'https://www.1mg.com/drugs/example-650mg-tablet-123' },
    { ...correct, title: 'Example Plus 500 mg Tablet', url: 'https://www.1mg.com/drugs/example-plus-500mg-tablet-123' },
    { ...correct, title: 'Other 500 mg Tablet', url: 'https://www.1mg.com/drugs/other-500mg-tablet-123' }
  ], 'Example', '500 mg')
  assert.equal(results.length, 1)
  assert.equal(results[0].pack, 10)
})
test('general use comes only from approved source and excludes dose guidance', () => {
  const result = { title: 'Example medicine', url: 'https://www.nhs.uk/medicines/example/', content: 'Example is used to treat pain.' }
  assert.equal(verifiedUse([result], 'Example').source, 'NHS')
  assert.equal(verifiedUse([{ ...result, content: 'Example is used to treat pain. Take 4 tablets.' }], 'Example').text, 'Example is used to treat pain.')
  assert.equal(verifiedUse([{ ...result, url: 'https://fake.example/medicines/example/' }], 'Example'), null)
})
test('server validates inputs and returns fallback without configured keys', async () => {
  const saved = process.env.TAVILY_API_KEY
  delete process.env.TAVILY_API_KEY
  try {
    const request = body => new Request('https://example.test/api/medicine-search', { method: 'POST', body: JSON.stringify(body) })
    assert.equal((await endpoint.fetch(request({ name: 'paracetamol', strength: '500 mg', quantity: -1 }))).status, 400)
    const response = await endpoint.fetch(request({ name: 'paracetamol', strength: '500 mg', quantity: 10 }))
    assert.equal(response.status, 200)
    const data = await response.json()
    assert.equal(data.products.length, 2)
    assert.equal(data.status, 'setup')
  } finally { if (saved !== undefined) process.env.TAVILY_API_KEY = saved }
})
