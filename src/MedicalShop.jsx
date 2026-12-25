import { useEffect, useRef, useState } from 'react'

const stores = [
  { id: '1mg', name: 'Tata 1mg', url: 'https://www.1mg.com/' },
  { id: 'apollo', name: 'Apollo Pharmacy', url: 'https://www.apollopharmacy.in/search-medicines' },
  { id: 'medplus', name: 'MedPlus Mart', url: 'https://play.google.com/store/apps/details?id=com.medplus.mobile.android' }
]
const initialMessage = 'Which tablet would you like to check? Enter the exact name and strength printed on the pack, or select a saved medicine.'
const money = value => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(value)

export default function MedicalShop({ medicines, onSetup, notify }) {
  const [messages, setMessages] = useState([{ role: 'guide', text: initialMessage }])
  const [input, setInput] = useState('')
  const [medicine, setMedicine] = useState(null)
  const [quantity, setQuantity] = useState(10)
  const [quotes, setQuotes] = useState({})
  const [editing, setEditing] = useState({})
  const [confirmations, setConfirmations] = useState({})
  const [sourceLinks, setSourceLinks] = useState({})
  const chatEnd = useRef(null)
  useEffect(() => { if (messages.length > 1) chatEnd.current?.scrollIntoView({ block: 'nearest' }) }, [messages])
  const append = (user, reply) => setMessages(old => [...old, { role: 'user', text: user }, { role: 'guide', text: reply }].slice(-30))
  const clearQuotes = () => { setQuotes({}); setEditing({}); setConfirmations({}); setSourceLinks({}) }
  const chooseMedicine = (name, source) => {
    const value = name.trim()
    if (!value) return
    setMedicine({ name: value, rx: source?.rx, stock: source?.stock })
    clearQuotes()
    append(value, 'I can help you check the tablet’s published information and compare the same product across pharmacy shops. Open the sources below, check the exact brand, strength, formulation and number of units, then enter the final price you see.')
    setInput('')
  }
  const send = event => {
    event.preventDefault()
    const text = input.trim()
    if (!text) return
    if (/\b(can i take|should i take|which (medicine|tablet)|how (much|many).*take|dose for|treat|cure|diagnos|substitut|alternative)\b/i.test(text)) {
      append(text, 'I cannot recommend medicines, change doses, or suggest substitutes. Please confirm the prescribed tablet with your doctor or pharmacist. I can help check its published product page and compare the identical product.')
      setInput(''); return
    }
    if (medicine && /^(compare( prices)?|price|prices|cheapest|tablet details|details|information|help|refill)$/i.test(text)) {
      append(text, 'Use the pharmacy and medicine-information links below. Prices must be checked at checkout for your location. I only compare the final amounts you enter.')
      setInput(''); return
    }
    const exact = text.replace(/^(?:tell me (?:about|the price of)|details (?:of|about)|what is|price of|compare prices? (?:of|for)|find|search for|check)\s+/i, '').replace(/\?$/, '').trim()
    const saved = medicines.find(m => [m.name, (m.name + ' ' + (m.strength || '')).trim()].some(n => n.toLowerCase() === exact.toLowerCase()))
    chooseMedicine(saved ? (saved.name + ' ' + (saved.strength || '')).trim() : exact, saved)
  }
  const changeQuantity = value => {
    const count = Math.max(1, Math.min(999, Number(value) || 1))
    if (count !== quantity) { setQuantity(count); clearQuotes() }
  }
  const recordQuote = (event, store) => {
    event.preventDefault()
    const total = Number(editing[store.id])
    if (!Number.isFinite(total) || total <= 0 || !confirmations[store.id]) return
    let source = ''
    if (sourceLinks[store.id]?.trim()) {
      try {
        const url = new URL(sourceLinks[store.id].trim())
        const domain = { '1mg': '1mg.com', apollo: 'apollopharmacy.in', medplus: 'medplusmart.com' }[store.id]
        if (url.protocol !== 'https:' || (url.hostname !== domain && !url.hostname.endsWith('.' + domain))) throw new Error('Invalid source')
        source = url.href
      } catch { notify('Use a valid HTTPS product link from ' + store.name); return }
    }
    setQuotes(old => ({ ...old, [store.id]: { total, checkedAt: Date.now(), quantity, medicineName: medicine.name, source } }))
    notify(store.name + ' price recorded')
  }
  const rows = stores.filter(s => quotes[s.id]).map(s => ({ ...s, ...quotes[s.id] })).sort((a, b) => a.total - b.total)
  const lowest = rows.length > 1 ? rows[0].total : null
  const copy = async text => {
    try { await navigator.clipboard.writeText(text); notify('Copied') }
    catch { notify('Copy unavailable. Select the text and copy it.') }
  }
  return <div className="shop-chat stack">
    <div className="shop-heading"><h1 className="title-lg">Medical Shop</h1><p className="muted-note">Tablet information and price comparison</p></div>
    <section className="chat-panel" aria-label="Medicine lookup chat">
      <div className="chat-history" role="log" aria-live="polite">
        {messages.map((m, i) => <div key={i} className={'chat-bubble ' + m.role}>{m.text}</div>)}
        <div ref={chatEnd} />
      </div>
      {medicines.length > 0 && <label className="form-field saved-med-select"><span>Saved medicines</span><select className="input" aria-label="Choose saved medicine" value="" onChange={e => { const m = medicines.find(x => x.id === e.target.value); if (m) chooseMedicine((m.name + ' ' + (m.strength || '')).trim(), m) }}><option value="">Select a medicine</option>{medicines.map(m => <option key={m.id} value={m.id}>{m.name} {m.strength}</option>)}</select></label>}
      <form className="chat-composer" onSubmit={send}><input aria-label="Medicine chat message" placeholder="Type medicine name…" maxLength={180} value={input} onChange={e => setInput(e.target.value)} /><button type="submit" className="chat-send" disabled={!input.trim()} aria-label="Send medicine message"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m22 2-7 20-4-9-9-4 20-7Z"/><path d="M22 2 11 13"/></svg></button></form>
    </section>
    {medicine ? <>
      <section className="card stack">
        <div className="row"><h2 className="title-md break">{medicine.name}</h2>{medicine.rx && <span className="badge">Rx</span>}</div>
        {medicine.stock !== undefined && <p className="meta">Your saved stock: {medicine.stock}</p>}
        <h3 className="title-sm">Tablet information</h3>
        <p className="muted-note">Check the exact branded product page. For uses, side effects and precautions, look up the active ingredient printed on the pack. Do not change the medicine or dose without your doctor or pharmacist.</p>
        <button className="btn" onClick={() => copy(medicine.name)}>Copy medicine name</button>
        <a className="btn" href="https://www.1mg.com/" target="_blank" rel="noopener noreferrer">Search Tata 1mg for details</a>
        <a className="btn" href="https://medlineplus.gov/druginformation.html" target="_blank" rel="noopener noreferrer">Medicine information (MedlinePlus)</a>
      </section>
      <section className="card stack">
        <h2 className="title-md">Compare pharmacy prices</h2>
        <p className="muted-note">Enter the final checkout amount, including delivery, for the identical medicine and quantity. Prices are checked by you, not fetched automatically.</p>
        <label className="form-field"><span>Required tablet quantity</span><input className="input" type="number" min="1" max="999" step="1" value={quantity} onChange={e => changeQuantity(e.target.value)} /></label>
        {stores.map(store => <form className="quote-card stack" key={store.id} onSubmit={e => recordQuote(e, store)}>
          <div className="row"><strong className="title-sm">{store.name}</strong>{quotes[store.id] && <span className="badge">Recorded</span>}</div>
          <a className="btn btn-sm" href={store.url} target="_blank" rel="noopener noreferrer">Open pharmacy {store.id === 'medplus' ? 'app' : 'website'}</a>
          <label className="form-field"><span>Final price (₹) for {quantity} tablets</span><input className="input" type="number" min="0.01" max="999999" step="0.01" placeholder="Enter checked price" value={editing[store.id] ?? ''} onChange={e => { setEditing(old => ({ ...old, [store.id]: e.target.value })); setConfirmations(old => ({ ...old, [store.id]: false })); setQuotes(old => { const next = { ...old }; delete next[store.id]; return next }) }} required /></label>
          <label className="form-field"><span>Product page link (optional)</span><input className="input" type="url" placeholder="https://…" value={sourceLinks[store.id] ?? ''} onChange={e => { setSourceLinks(old => ({ ...old, [store.id]: e.target.value })); setQuotes(old => { const next = { ...old }; delete next[store.id]; return next }) }} /></label>
          <label className="quote-check"><input type="checkbox" checked={!!confirmations[store.id]} onChange={e => { setConfirmations(old => ({ ...old, [store.id]: e.target.checked })); if (!e.target.checked) setQuotes(old => { const next = { ...old }; delete next[store.id]; return next }) }} /><span>I checked the same brand, strength, formulation, quantity and final delivery cost.</span></label>
          <button type="submit" className="btn btn-primary btn-sm" disabled={!confirmations[store.id] || !(Number(editing[store.id]) > 0)}>Record price</button>
        </form>)}
      </section>
      <section className="card stack" aria-label="Checked price results">
        <h2 className="title-md">Price comparison</h2>
        {!rows.length && <p className="muted-note">No prices recorded. Check a pharmacy site and enter its total.</p>}
        {rows.length === 1 && <p className="muted-note">Add another checked price to compare.</p>}
        {rows.map(row => <div className={'price-result ' + (row.total === lowest ? 'best' : '')} key={row.id}><div><strong>{row.name}</strong><div className="meta">Checked by you · {new Date(row.checkedAt).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' })}</div>{row.source && <a className="quote-source" href={row.source} target="_blank" rel="noopener noreferrer">Checked product page</a>}{row.total === lowest && <span className="badge lowest-price">Lowest entered price</span>}</div><strong className="tabular">{money(row.total)}</strong></div>)}
        <p className="muted-note">Prices can change. Confirm availability and price at checkout. Prescription medicines need a valid prescription where required.</p>
      </section>
      <section className="card stack"><h2 className="title-md">Refill request</h2><p className="muted-note">I need to refill {medicine.name}, quantity {quantity}. Please confirm availability and final price.{medicine.rx ? ' I will provide a valid prescription.' : ''}</p><button className="btn" onClick={() => copy('Refill request: ' + medicine.name + ', quantity ' + quantity + '. Please confirm availability and final price.')}>Copy refill request</button></section>
      <button className="btn" onClick={() => { setMedicine(null); setMessages([{ role: 'guide', text: initialMessage }]); setInput(''); clearQuotes() }}>Check another tablet</button>
    </> : <p className="muted-note">Type a tablet name to continue. No medical advice or live prices are generated.</p>}
    {!medicines.length && <button className="btn" onClick={onSetup}>Add saved medicine</button>}
  </div>
}
