import { useEffect, useRef, useState } from 'react'
import { SendIcon } from './FamilyChat'
import { catalog, orderProducts, parseStrength, validName } from '../shared/medicineSearch'

const welcome = 'Which tablet would you like to buy? Enter the exact medicine name from the pack or prescription.'
const question = 'What strength is printed on your pack or prescription? Enter each strength with its unit, for example 500 mg or 500 mg + 125 mg. I cannot choose your dose.'
const amount = 'How many tablets do you need to purchase? This is the total purchase quantity, not the number to take.'
const statusText = {
  setup: 'Live pharmacy search needs the administrator to add a search API key. Showing saved matches if available.',
  unavailable: 'Live pharmacy search is unavailable. Try again later.',
  limit: 'Search limit reached. Please wait a minute.',
  offline: 'Live pharmacy search is unavailable.'
}

export default function MedicalShop({ medicines, onSetup }) {
  const [messages, setMessages] = useState([{ role: 'guide', text: welcome }])
  const [stage, setStage] = useState('name')
  const [name, setName] = useState('')
  const [strength, setStrength] = useState('')
  const [input, setInput] = useState('')
  const [quantity, setQuantity] = useState(0)
  const [results, setResults] = useState(null)
  const [busy, setBusy] = useState(false)
  const [prices, setPrices] = useState({})
  const [copyStatus, setCopyStatus] = useState('')
  const history = useRef(null)
  const operation = useRef(0)
  useEffect(() => () => { operation.current++ }, [])
  useEffect(() => { if (history.current) history.current.scrollTop = history.current.scrollHeight }, [messages, busy])
  const append = (user, guide) => setMessages(old => [...old, ...(user ? [{ role: 'user', text: user }] : []), ...(guide ? [{ role: 'guide', text: guide }] : [])])
  const reset = () => {
    operation.current++; setMessages([{ role: 'guide', text: welcome }]); setStage('name'); setName(''); setStrength(''); setInput(''); setQuantity(0); setResults(null); setBusy(false); setPrices({}); setCopyStatus('')
  }
  const choose = value => {
    const cleaned = value.trim().replace(/^(?:find|search for|buy|price of|details of)\s+/i, '').replace(/\?$/, '').trim()
    if (!validName(cleaned)) { append(value, 'Please enter only the tablet name. For dose or treatment questions, contact a doctor or pharmacist.'); return }
    setName(cleaned); setStage('strength'); setInput(''); append(cleaned, question)
  }
  const lookup = async (count) => {
    const run = ++operation.current
    setBusy(true); setStage('done'); setQuantity(count); setPrices({}); setResults(null)
    append(String(count), 'Checking matching product pages for ' + name + ', ' + strength + '…')
    let data = { ...catalog(name, strength), status: 'offline' }
    try {
      const response = await fetch('/api/medicine-search', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, strength, quantity: count }), signal: AbortSignal.timeout(24000) })
      if (response.ok && response.headers.get('content-type')?.includes('application/json')) data = await response.json()
    } catch {}
    if (run !== operation.current) return
    setResults({ ...data, products: orderProducts(data.products, count) })
    append(null, data.use ? data.use.text : 'I could not verify the general use of this exact medicine. Check with a pharmacist.')
    append(null, data.products.length ? 'Matching product pages are below. Check the exact brand, strength and pack size before buying.' : 'No matching product page could be verified. I will not send you to an unrelated product or a search page.')
    setBusy(false)
  }
  const submit = e => {
    e.preventDefault()
    const value = input.trim()
    if (!value || busy || stage === 'done') return
    setInput('')
    if (stage === 'name') { choose(value); return }
    if (stage === 'strength') {
      const parsed = parseStrength(value)
      if (!parsed) { append(value, 'Enter the printed strength with mg, mcg, g or IU. For combination tablets, enter all strengths, e.g. 500 mg + 125 mg.'); return }
      setStrength(parsed); setStage('quantity'); append(value, amount); return
    }
    if (stage === 'quantity') {
      const count = /^(\d{1,3})(?:\s+tablets?)?$/i.exec(value)
      if (!count || Number(count[1]) < 1) { append(value, 'Enter a whole number from 1 to 999 for the total tablets you want to purchase.'); return }
      lookup(Number(count[1]))
    }
  }
  const checked = Object.entries(prices).filter(([, p]) => p.confirmed && Number(p.total) > 0)
  const low = checked.length > 1 ? Math.min(...checked.map(([, p]) => Number(p.total))) : null
  return <div className="shop-chat stack">
    <div className="shop-heading"><h1 className="title-lg">Medical Shop</h1><p className="muted-note">Search by any tablet name and printed strength.</p></div>
    <section className="chat-panel" aria-label="Medicine shopping chat">
      <div className="chat-history shop-history" ref={history} role="log" aria-live="polite">{messages.map((message, i) => <div className={'chat-bubble ' + message.role} key={i}>{message.text}</div>)}</div>
      {stage === 'name' && medicines.length > 0 && <label className="form-field"><span>Choose a saved medicine</span><select className="input" value="" onChange={e => { const med = medicines.find(m => m.id === e.target.value); if (med) choose(med.name) }}><option value="">Select medicine</option>{medicines.map(m => <option key={m.id} value={m.id}>{m.name} {m.strength}</option>)}</select></label>}
      {stage !== 'done' && <form className="chat-composer" onSubmit={submit}><input aria-label="Medicine chat message" placeholder={stage === 'name' ? 'Medicine name…' : stage === 'strength' ? 'Printed strength…' : 'Total purchase quantity…'} inputMode={stage === 'quantity' ? 'numeric' : 'text'} maxLength={100} value={input} onChange={e => setInput(e.target.value)} /><button type="submit" className="chat-send" disabled={!input.trim()} aria-label="Send medicine message"><SendIcon /></button></form>}
      {busy && <p className="muted-note" role="status">Looking for product pages…</p>}
      {stage !== 'name' && <button className="btn btn-sm" onClick={reset}>Find another tablet</button>}
    </section>
    {results && <section className="card stack" aria-label="Matching pharmacy product pages">
      <h2 className="title-md break">{name} · {strength}</h2><p className="meta">Requested purchase quantity: {quantity} tablets</p>
      {results.use && <a className="quote-source" href={results.use.url} target="_blank" rel="noopener noreferrer">General use source: {results.use.source}</a>}
      {statusText[results.status] && <p className="muted-note">{statusText[results.status]}</p>}
      {results.cached && <p className="muted-note">Some links are previously verified listings. Current stock and prices are not checked.</p>}
      {results.products.map(product => <div key={product.url} className="product-card stack">
        <div><div className="title-sm">{product.store}</div><p className="break">{product.title}</p><p className="meta">{product.cached ? 'Saved product link' : 'Web search match'}</p>{product.brandNote && <p className="meta">{product.brandNote}. Confirm the brand on your prescription.</p>}<p className="meta">{product.pack ? 'Listed pack: ' + product.pack + ' tablets. Adjust pack quantity on the retailer page.' : 'Pack quantity not verified. Check on product page.'}</p></div>
        <a className="btn btn-primary" href={product.url} target="_blank" rel="noopener noreferrer">Open product page</a>
        <details><summary>Compare checked price</summary><div className="stack member-list"><label className="form-field"><span>Final price (₹) for {quantity} tablets</span><input className="input" type="number" min="0.01" step="0.01" value={prices[product.url]?.total || ''} onChange={e => setPrices(old => ({ ...old, [product.url]: { total: e.target.value, confirmed: false } }))} /></label><label className="quote-check"><input type="checkbox" checked={!!prices[product.url]?.confirmed} disabled={!(Number(prices[product.url]?.total) > 0)} onChange={e => setPrices(old => ({ ...old, [product.url]: { ...old[product.url], confirmed: e.target.checked } }))} /><span>I checked the identical brand, strength, formulation, quantity and final price including delivery.</span></label>{prices[product.url]?.confirmed && Number(prices[product.url].total) === low && <span className="badge lowest-price">Lowest entered price</span>}</div></details>
      </div>)}
      <p className="muted-note">Confirm exact formulation, price, stock and any prescription requirement at checkout. Do not change your prescribed medicine or dose.</p>
      <button className="btn btn-sm" onClick={async () => { try { await navigator.clipboard.writeText('Refill request: ' + name + ', ' + strength + ', ' + quantity + ' tablets. Please confirm exact product, availability and final price.'); setCopyStatus('Refill request copied.') } catch { setCopyStatus('Could not copy. Please try again.') } }}>Copy refill request</button>
      {copyStatus && <p className="meta" role="status">{copyStatus}</p>}
      {!results.products.length && <button className="btn" onClick={() => lookup(quantity)}>Try again</button>}
    </section>}
    {!medicines.length && stage === 'name' && <button className="btn" onClick={onSetup}>Add saved medicine</button>}
  </div>
}
