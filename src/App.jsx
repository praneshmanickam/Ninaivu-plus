import { useEffect, useRef, useState } from 'react'
import { BrowserRouter, useLocation, useNavigate } from 'react-router-dom'
import { icons } from './icons'
import { readVoice, writeVoice, deleteVoice } from './voiceStorage'

const slots = ['Morning', 'Afternoon', 'Evening', 'Night']
const languages = { English: 'en-IN', Tamil: 'ta-IN', Malayalam: 'ml-IN' }
const storageKey = 'ninaivu-plus-local-v1'
const initialData = { medicines: [], contacts: [], mood: '', limit: 8, voice: { lang: 'Tamil', volume: 80, repeat: 2, slots: { Morning: true, Afternoon: true, Evening: true, Night: false } }, day: '' }
const navItems = [['/parent', 'Home', 'home'], ['/shop', 'Shop', 'shop'], ['/voice', 'Voice', 'voice'], ['/child', 'Family', 'family'], ['/sos', 'SOS', 'sos']]
const today = () => new Date().toLocaleDateString('en-CA')
function localAlarmTime(medicine) {
  const time = new Date()
  const [h, m] = medicine.time.split(':').map(Number)
  time.setHours(h, m, 0, 0)
  return time.getTime()
}
const timeLabel = (time) => {
  const [hour, minute] = time.split(':').map(Number)
  return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`
}
function internationalPhone(value) {
  const cleaned = String(value).replace(/[\s()-]/g, '')
  if (/^\+?[1-9]\d{9}$/.test(cleaned) && !cleaned.startsWith('+')) return '+91' + cleaned
  if (/^\+[1-9]\d{6,14}$/.test(cleaned)) return cleaned
  if (/^91[1-9]\d{9}$/.test(cleaned)) return '+' + cleaned
  return null
}
function loadData() {
  try {
    const old = JSON.parse(localStorage.getItem(storageKey) || 'null')
    if (!old || !Array.isArray(old.medicines) || !Array.isArray(old.contacts)) return { ...initialData, day: today() }
    return { ...initialData, ...old, voice: { ...initialData.voice, ...old.voice }, day: today(), medicines: old.medicines.map(m => old.day === today() ? m : { ...m, status: 'Pending', snooze: null, deducted: 0 }), mood: old.day === today() ? old.mood : '' }
  } catch { return { ...initialData, day: today() } }
}
function Icon({ name }) { return <span className="icon" aria-hidden="true" dangerouslySetInnerHTML={{ __html: icons[name] || icons.heart }} /> }
function Sym({ name, tone = '' }) { return <span className={`sym-box ${tone}`}><Icon name={name} /></span> }
function Btn({ children, variant = '', className = '', ...props }) { return <button type="button" className={`btn ${variant ? 'btn-' + variant : ''} ${className}`} {...props}>{children}</button> }
function Field({ label, ...props }) { return <label className="form-field"><span>{label}</span><input className="input" {...props} /></label> }
function Ring({ pct, label }) {
  const c = 2 * Math.PI * 40
  return <div className="ring-gauge"><svg width="96" height="96" aria-hidden="true"><circle cx="48" cy="48" r="40" fill="none" stroke="#E4E4E7" strokeWidth="8" /><circle cx="48" cy="48" r="40" fill="none" stroke="var(--sage)" strokeWidth="8" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} /></svg><div className="ring-gauge-text"><span className="title-md tabular">{pct}%</span><span className="label">{label}</span></div></div>
}
function Wave({ playing }) { return <div className={`wave ${playing ? '' : 'paused'}`} aria-hidden="true">{[0, 90, 180, 270, 120, 210].map(n => <span key={n} style={{ animationDelay: n + 'ms' }} />)}</div> }
function AppContent() {
  const [data, setData] = useState(loadData)
  const [role, setRole] = useState('Parent')
  const [slot, setSlot] = useState('Morning')
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState(null)
  const [shopId, setShopId] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [toast, setToast] = useState('')
  const [storageError, setStorageError] = useState(false)
  const [drawer, setDrawer] = useState(null)
  const [popupId, setPopupId] = useState(null)
  const [playing, setPlaying] = useState(false)
  const [recording, setRecording] = useState(false)
  const [savedVoice, setSavedVoice] = useState(null)
  const [draftVoice, setDraftVoice] = useState(null)
  const [previewUrl, setPreviewUrl] = useState(null)
  const [voiceLoading, setVoiceLoading] = useState(true)
  const [savingVoice, setSavingVoice] = useState(false)
  const [arming, setArming] = useState(false)
  const [armed, setArmed] = useState(false)
  const recorder = useRef(null)
  const stream = useRef(null)
  const player = useRef(null)
  const playbackUrl = useRef(null)
  const audioContext = useRef(null)
  const oscillatorNodes = useRef([])
  const playbackTimer = useRef(null)
  const playbackRun = useRef(0)
  const recordingTimer = useRef(null)
  const recordPending = useRef(false)
  const mounted = useRef(true)
  const toastTimer = useRef(null)
  const notified = useRef(new Set())
  const viewport = useRef(null)
  const location = useLocation()
  const navigate = useNavigate()
  const path = location.pathname
  const meds = data.medicines
  const pending = meds.filter(m => m.status === 'Pending')
  const taken = meds.filter(m => m.status === 'Taken')
  const missed = meds.filter(m => m.status === 'Missed')
  const low = meds.filter(m => m.stock <= data.limit)
  const pct = meds.length ? Math.round(taken.length / meds.length * 100) : 0
  const next = [...pending].sort((a, b) => a.time.localeCompare(b.time))[0]
  const nextAlarm = [...pending].filter(m => data.voice.slots[m.slot] && (m.snooze || localAlarmTime(m)) >= Date.now() - 60000).sort((a, b) => (a.snooze || localAlarmTime(a)) - (b.snooze || localAlarmTime(b)))[0]
  const popup = meds.find(m => m.id === popupId)
  const selected = meds.find(m => m.id === shopId) || meds[0]
  const isSignup = path === '/signup'
  const say = (message) => { setToast(message); clearTimeout(toastTimer.current); toastTimer.current = setTimeout(() => setToast(''), 3000) }
  const go = (route) => { setDrawer(null); setPopupId(null); stopSpeech(); navigate(route) }
  const update = (part) => setData(old => ({ ...old, ...part }))
  const updateVoice = (part) => setData(old => ({ ...old, voice: { ...old.voice, ...part } }))
  useEffect(() => { try { localStorage.setItem(storageKey, JSON.stringify(data)); setStorageError(false) } catch { setStorageError(true) } }, [data])
  useEffect(() => { viewport.current?.scrollTo(0, 0); if (path !== '/voice' && recorder.current?.state === 'recording') recorder.current.stop() }, [path])
  useEffect(() => {
    const timer = setInterval(() => {
      if (data.day !== today()) {
        notified.current.clear()
        setData(old => ({ ...old, day: today(), mood: '', medicines: old.medicines.map(m => ({ ...m, status: 'Pending', snooze: null, deducted: 0 })) }))
        return
      }
      if (popupId) return
      const now = new Date()
      const minute = now.getHours() * 60 + now.getMinutes()
      const due = data.medicines.find(m => {
        const [h, min] = m.time.split(':').map(Number)
        const key = m.id + '-' + (m.snooze || data.day)
        return m.status === 'Pending' && data.voice.slots[m.slot] && !notified.current.has(key) && (m.snooze ? Date.now() >= m.snooze : h * 60 + min === minute)
      })
      if (due) {
        notified.current.add(due.id + '-' + (due.snooze || data.day))
        setPopupId(due.id)
        if (armed && !recording) startAlarm(due)
      }
    }, 1000)
    return () => clearInterval(timer)
  }, [data, popupId, armed, recording, savedVoice])
  useEffect(() => {
    mounted.current = true
    let active = true
    readVoice().then(blob => { if (active && blob instanceof Blob && blob.size) setSavedVoice(blob) }).catch(() => { if (active) say('Saved voice storage is unavailable') }).finally(() => { if (active) setVoiceLoading(false) })
    return () => {
      active = false
      mounted.current = false
      clearTimeout(toastTimer.current)
      clearTimeout(recordingTimer.current)
      stopPlayback()
      const rec = recorder.current
      if (rec?.state === 'recording') { rec.onstop = null; rec.stop() }
      stream.current?.getTracks().forEach(t => t.stop())
      audioContext.current?.close().catch(() => {})
      audioContext.current = null
    }
  }, [])
  useEffect(() => {
    const blob = draftVoice || savedVoice
    if (!blob) { setPreviewUrl(null); return }
    const url = URL.createObjectURL(blob)
    setPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [draftVoice, savedVoice])
  function stopPlayback() {
    playbackRun.current += 1
    clearTimeout(playbackTimer.current)
    window.speechSynthesis?.cancel()
    player.current?.pause()
    player.current = null
    if (playbackUrl.current) URL.revokeObjectURL(playbackUrl.current)
    playbackUrl.current = null
    oscillatorNodes.current.forEach(node => { try { node.stop() } catch {} })
    oscillatorNodes.current = []
  }
  function stopSpeech() { stopPlayback(); setPlaying(false) }
  function voicePlayback(medicine, run) {
    const complete = () => { if (playbackRun.current === run) { stopPlayback(); setPlaying(false) } }
    const fail = () => { if (playbackRun.current === run) { complete(); say('Voice playback was unavailable on this device') } }
    let remaining = data.voice.repeat
    if (savedVoice) {
      const url = URL.createObjectURL(savedVoice)
      playbackUrl.current = url
      const audio = new Audio(url)
      player.current = audio
      audio.volume = data.voice.volume / 100
      audio.onended = () => {
        if (playbackRun.current !== run) return
        if (--remaining > 0) { audio.currentTime = 0; audio.play().catch(fail) } else complete()
      }
      audio.onerror = fail
      audio.play().catch(fail)
      return
    }
    if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) { fail(); return }
    const name = medicine?.name || 'your medicine'
    const messages = { English: `It is time for ${name}. Follow your prescribed instructions.`, Tamil: `${name} மருந்து எடுத்துக்கொள்ளும் நேரம். மருத்துவரின் அறிவுரையைப் பின்பற்றுங்கள்.`, Malayalam: `${name} കഴിക്കാനുള്ള സമയം. ഡോക്ടറുടെ നിർദ്ദേശങ്ങൾ പാലിക്കുക.` }
    const play = () => {
      if (playbackRun.current !== run) return
      const utterance = new SpeechSynthesisUtterance(messages[data.voice.lang])
      utterance.lang = languages[data.voice.lang]; utterance.volume = data.voice.volume / 100
      utterance.onend = () => { if (--remaining > 0) play(); else complete() }
      utterance.onerror = fail
      window.speechSynthesis.speak(utterance)
    }
    play()
  }
  function speak(medicine) {
    if (playing) { stopSpeech(); return }
    stopPlayback()
    setPlaying(true)
    voicePlayback(medicine, playbackRun.current)
  }
  async function unlockAlarm() {
    const Context = window.AudioContext || window.webkitAudioContext
    if (!Context) throw new Error('Sound is not supported')
    if (!audioContext.current || audioContext.current.state === 'closed') audioContext.current = new Context()
    const ctx = audioContext.current
    if (ctx.state !== 'running') await Promise.race([ctx.resume(), new Promise((_, reject) => setTimeout(() => reject(new Error('Sound permission timed out')), 2000))])
    if (ctx.state !== 'running') throw new Error('Sound is blocked')
    return ctx
  }
  async function enableAlarm() {
    if (armed) { setArmed(false); stopSpeech(); say('Alarm sound disabled'); return }
    setArming(true)
    try { await unlockAlarm(); setArmed(true); say('Alarm sound enabled while this app is open') }
    catch { say('Unable to enable sound. Visual reminders still work.') }
    finally { setArming(false) }
  }
  function startAlarm(medicine) {
    stopPlayback()
    const run = playbackRun.current
    setPlaying(true)
    const ctx = audioContext.current
    if (ctx?.state === 'running') {
      const begin = ctx.currentTime + .03
      for (let i = 0; i < 3; i++) {
        const tone = ctx.createOscillator()
        const gain = ctx.createGain()
        const at = begin + i * .42
        tone.type = 'sine'; tone.frequency.value = 740
        const loudness = Math.max(.01, data.voice.volume / 100 * .14)
        gain.gain.setValueAtTime(.001, at)
        gain.gain.exponentialRampToValueAtTime(loudness, at + .025)
        gain.gain.exponentialRampToValueAtTime(.001, at + .28)
        tone.connect(gain); gain.connect(ctx.destination)
        tone.start(at); tone.stop(at + .3)
        tone.onended = () => { tone.disconnect(); gain.disconnect(); oscillatorNodes.current = oscillatorNodes.current.filter(node => node !== tone) }
        oscillatorNodes.current.push(tone)
      }
      playbackTimer.current = setTimeout(() => { if (playbackRun.current === run) voicePlayback(medicine, run) }, 1500)
    } else {
      voicePlayback(medicine, run)
    }
  }
  async function testAlarm() {
    if (playing) { stopSpeech(); return }
    try { await unlockAlarm(); startAlarm(nextAlarm) }
    catch { say('Alarm tone is unavailable on this device'); speak(nextAlarm) }
  }
  async function toggleRecording() {
    if (recording) { if (recorder.current?.state === 'recording') recorder.current.stop(); return }
    if (recordPending.current) return
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { say('Recording is not supported on this device'); return }
    recordPending.current = true
    try {
      const mic = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (!mounted.current) { mic.getTracks().forEach(t => t.stop()); return }
      stream.current = mic; stopSpeech()
      const rec = new MediaRecorder(mic); recorder.current = rec
      const chunks = []
      rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data) }
      rec.onstop = () => {
        clearTimeout(recordingTimer.current)
        mic.getTracks().forEach(t => t.stop())
        if (!mounted.current) return
        setRecording(false)
        const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' })
        if (blob.size) { setDraftVoice(blob); say('Recording ready. Save it as your alarm.') } else say('No audio recorded. Try again.')
      }
      rec.onerror = () => { clearTimeout(recordingTimer.current); mic.getTracks().forEach(t => t.stop()); setRecording(false); say('Recording failed') }
      rec.start(); setRecording(true)
      recordingTimer.current = setTimeout(() => { if (rec.state === 'recording') rec.stop() }, 60000)
    } catch { stream.current?.getTracks().forEach(t => t.stop()); say('Microphone access unavailable') }
    finally { recordPending.current = false }
  }
  async function saveRecording() {
    if (!draftVoice || recording || savingVoice) return
    setSavingVoice(true)
    try { await writeVoice(draftVoice); setSavedVoice(draftVoice); setDraftVoice(null); say('Voice saved as your alarm') }
    catch { say('Could not save the recording. Try again.') }
    finally { setSavingVoice(false) }
  }
  async function removeRecording() {
    if (savingVoice || recording) return
    stopSpeech()
    if (draftVoice) { setDraftVoice(null); say('Unsaved recording discarded'); return }
    setSavingVoice(true)
    try { await deleteVoice(); setSavedVoice(null); say('Saved recording removed') }
    catch { say('Could not delete the recording. Try again.') }
    finally { setSavingVoice(false) }
  }
  function saveMed(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const name = String(form.get('name')).trim()
    if (!name) return
    const med = { id: editing?.id || crypto.randomUUID(), slot, name, strength: String(form.get('strength')).trim(), qty: Math.max(1, Number(form.get('qty'))), time: String(form.get('time')), stock: Math.max(0, Number(form.get('stock'))), rx: form.get('rx') === 'on', status: editing?.status || 'Pending', deducted: editing?.deducted || 0, snooze: null }
    setData(old => ({ ...old, medicines: editing ? old.medicines.map(m => m.id === editing.id ? med : m) : [...old.medicines, med] }))
    setAdding(false); setEditing(null); say('Medicine saved')
  }
  function mark(id, status) {
    setData(old => ({ ...old, medicines: old.medicines.map(m => { if (m.id !== id || m.status === status) return m; const restored = m.status === 'Taken' ? (m.deducted || 0) : 0; const available = m.stock + restored; const deducted = status === 'Taken' ? Math.min(m.qty, available) : 0; return { ...m, status, stock: available - deducted, deducted, snooze: null } }) }))
    setPopupId(null); stopSpeech(); say(status === 'Taken' ? 'Marked as taken' : 'Status updated')
  }
  function saveContact(e) {
    e.preventDefault(); const form = new FormData(e.currentTarget)
    const phone = internationalPhone(form.get('phone'))
    if (!phone) { say('Enter an Indian 10-digit number or use +country code'); return }
    const name = String(form.get('name')).trim()
    if (!name) return
    update({ contacts: [...data.contacts, { id: crypto.randomUUID(), name, phone }] })
    e.currentTarget.reset(); say('Contact saved')
  }
  const whatsappLink = phone => { const number = internationalPhone(phone); return number ? 'https://wa.me/' + number.slice(1) : null }
  const smsLink = (phone) => 'sms:' + phone + '?body=' + encodeURIComponent('I need help. Please call me as soon as possible.')
  const feature = (name, icon, tone, route, desc) => <button className="orbital-node" onClick={() => setDrawer({ title: name, details: [desc], action: route, button: 'Open ' + name })}><Sym name={icon} tone={tone} /><span className="title-sm">{name}</span></button>
  function renderLanding() {
    return <div className="stack" style={{ gap: 18, minHeight: '100%' }}>
      <div className="row brand"><span className="brand-mark">N+</span><div><div className="title-md">Ninaivu+</div><div className="meta">நினைவு+</div></div></div>
      <div className="shape-arch stack" style={{ gap: 14 }}><div style={{ margin: '0 auto' }}><Sym name="heart" tone="sage" /></div><h1 className="title-lg">Never forget. Always care.</h1><p className="muted-note">Helping families care for their parents, near or far.</p><Btn variant="primary" onClick={() => go('/setup')}>Get Started</Btn><Btn onClick={() => go('/login')}>Login preview</Btn></div>
      <div className="orbital-grid">{feature('Voice Reminders', 'voice', 'sage', '/voice', 'Record your voice and use it as a medicine alarm.')}{feature('Stock Watch', 'box', 'amber', '/setup', 'Track daily medicines and remaining stock.')}{feature('SOS', 'shield', 'crimson', '/sos', 'Call 112 or open a family contact in WhatsApp.')}{feature('Family', 'family', 'sage', '/child', 'View local information. Family sync is not connected.')}</div>
      <p className="muted-note" style={{ textAlign: 'center', marginTop: 'auto' }}>Your saved details stay on this browser.</p>
    </div>
  }
  function renderAuth() {
    return <div className="stack" style={{ gap: 16 }}><div className="row"><Btn className="btn-sm" style={{ width: 'auto' }} onClick={() => go('/')}>Back</Btn><span className="badge">Preview</span></div><div className="shape-arch stack"><div style={{ margin: 'auto' }}><Sym name="user" tone="sage" /></div><h1 className="title-lg">{isSignup ? 'Sign Up' : 'Login'}</h1></div><div className="seg seg-2">{['Parent', 'Child'].map(r => <button key={r} className={role === r ? 'active' : ''} onClick={() => setRole(r)}>{r}</button>)}</div><div className="seg seg-2"><button className={!isSignup ? 'active' : ''} onClick={() => go('/login')}>Login</button><button className={isSignup ? 'active' : ''} onClick={() => go('/signup')}>Sign Up</button></div><p className="muted-note">Online accounts are not connected yet. You can explore the interface without entering personal details.</p><Btn variant="primary" onClick={() => go(role === 'Parent' ? '/parent' : '/child')}>Continue to preview</Btn><Btn onClick={() => go('/setup')}>Medicine Setup</Btn></div>
  }
  function renderSetup() {
    const list = meds.filter(m => m.slot === slot)
    return <div className="stack"><div className="row"><h1 className="title-lg">Medicine Setup</h1><Btn variant="primary" className="btn-sm" style={{ width: 'auto' }} onClick={() => go('/parent')}>Done</Btn></div><div className="slot-slant-bar">{slots.map(s => <button key={s} className={s === slot ? 'active' : ''} onClick={() => { setSlot(s); setEditing(null); setAdding(false) }}>{s}</button>)}</div>{list.length === 0 && <div className="card muted-note">No medicines for {slot.toLowerCase()}.</div>}{list.map(m => <div className="shape-ticket" key={m.id}><Sym name="pill" tone="sage" /><div className="break" style={{ flex: 1 }}><div className="title-sm">{m.name} {m.rx && <span className="badge">Rx</span>}</div><div className="meta">{m.strength} · {timeLabel(m.time)} · {m.stock} left</div></div><button className="icon-btn" aria-label={'Edit ' + m.name} onClick={() => { setEditing(m); setAdding(true) }}>Edit</button><button className="icon-btn" aria-label={'Remove ' + m.name} onClick={() => { if (window.confirm('Remove this medicine?')) { setData(old => ({ ...old, medicines: old.medicines.filter(x => x.id !== m.id) })); setEditing(null); setAdding(false); say('Medicine removed') } }}><Icon name="trash" /></button></div>)}<Btn onClick={() => { setEditing(null); setAdding(!adding) }}><Icon name="plus" />{adding ? 'Cancel' : 'Add Medicine'}</Btn>{adding && <form key={editing?.id || 'new'} className="card stack" onSubmit={saveMed}><Field label="Medicine name" name="name" required maxLength={80} defaultValue={editing?.name} /><Field label="Strength (as prescribed)" name="strength" maxLength={40} defaultValue={editing?.strength} /><div className="grid-2"><Field label="Units per dose" name="qty" type="number" min="1" step="1" required defaultValue={editing?.qty || 1} /><Field label="Stock remaining" name="stock" type="number" min="0" step="1" required defaultValue={editing?.stock ?? 10} /></div><Field label="Reminder time" name="time" type="time" required defaultValue={editing?.time || '08:00'} /><label><input type="checkbox" name="rx" defaultChecked={editing?.rx || false} /> Prescription required</label><Btn type="submit" variant="primary">Save Medicine</Btn></form>}<p className="muted-note">Use the schedule and dose prescribed by your doctor.</p></div>
  }
  function renderHome() {
    return <div className="stack"><div className="row"><div><div className="meta">{new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</div><h1 className="title-lg">Vanakkam!</h1></div></div>{next ? <button className="shape-arch-dark" onClick={() => setPopupId(next.id)}><Sym name="pill" tone="dark" /><div className="label" style={{ color: '#D6E9DE', marginTop: 8 }}>Next · {next.slot} · {timeLabel(next.time)}</div><div className="title-lg break">{next.name} {next.strength}</div><div className="meta" style={{ color: '#fff', marginTop: 6 }}>{next.qty} unit(s) · Open reminder</div></button> : <div className="shape-arch stack"><div className="title-md">{meds.length ? 'No pending medicines' : 'Set up your medicines'}</div><Btn variant="primary" onClick={() => go('/setup')}>Medicine Setup</Btn></div>}<div className="card row"><Ring pct={pct} label="Done" /><div className="stack" style={{ gap: 6, textAlign: 'right' }}><span className="label">Daily Progress</span><span className="title-lg tabular">{taken.length} / {meds.length}</span><span className="meta">Recorded today</span></div></div><div className="grid-3">{[['Taken', taken, 'sage'], ['Pending', pending, 'amber'], ['Missed', missed, 'crimson']].map(([label, list, tone]) => <button className="card shape-circle clickable" key={label} onClick={() => setDrawer({ title: label, details: list.length ? list.map(m => m.name + ' · ' + timeLabel(m.time)) : ['None'] })}><span className={'kpi c-' + tone}>{list.length}</span><span className={'label c-' + tone}>{label}</span></button>)}</div><div className="shape-ticket"><span className="title-sm">Low stock · {low.length}</span><div className="row"><button className="icon-btn" aria-label="Decrease stock limit" onClick={() => update({ limit: Math.max(1, data.limit - 1) })}>−</button><span className="tabular">{data.limit}</span><button className="icon-btn" aria-label="Increase stock limit" onClick={() => update({ limit: Math.min(100, data.limit + 1) })}>+</button></div></div>{meds.map(m => <div className="card stack" key={m.id}><div className="row"><div className="break"><div className="title-sm">{m.name}</div><div className="meta">{timeLabel(m.time)} · {m.stock} remaining · {m.status}</div></div><button className="icon-btn" aria-label={'Reminder for ' + m.name} onClick={() => setPopupId(m.id)}><Icon name="clock" /></button></div><div className="grid-2"><Btn className="btn-sm" variant={m.status === 'Taken' ? 'primary' : ''} disabled={m.status === 'Taken'} onClick={() => mark(m.id, 'Taken')}>Taken</Btn><Btn className="btn-sm" disabled={m.status === 'Missed'} onClick={() => mark(m.id, 'Missed')}>Missed</Btn></div></div>)}<div className="stack" style={{ alignItems: 'center' }}><span className="label">Mood Check-In</span><div className="row">{[['Good', 'smile'], ['Calm', 'meh'], ['Unwell', 'frown']].map(([m, icon]) => <button key={m} className={`card shape-circle ${data.mood === m ? 'btn-primary' : ''}`} style={{ width: 80, cursor: 'pointer' }} onClick={() => { update({ mood: m }); say('Mood saved on this device') }}><Icon name={icon} /><span className="meta">{m}</span></button>)}</div></div><Btn onClick={() => go('/setup')}>Manage Medicines</Btn><Btn variant="primary" onClick={() => go('/sos')}><Icon name="family" /> Family contacts</Btn></div>
  }
  function renderShop() {
    return <div className="stack"><h1 className="title-lg">Medical Shop</h1><p className="muted-note">Prepare a refill request. Prices, availability and delivery are not checked by Ninaivu+.</p>{!selected ? <div className="card stack">Add your medicines first.<Btn variant="primary" onClick={() => go('/setup')}>Medicine Setup</Btn></div> : <><div className="label">Select medicine</div><div className="chip-row">{meds.map(m => <button key={m.id} className={`med-chip ${selected.id === m.id ? 'active' : ''}`} onClick={() => setShopId(m.id)}>{m.name}</button>)}</div><div className="shape-ticket"><div className="break"><div className="title-sm">{selected.name} {selected.strength}</div><div className="meta">{selected.stock} left</div></div><div className="row"><button className="icon-btn" aria-label="Decrease quantity" onClick={() => setQuantity(q => Math.max(1, q - 1))}>−</button>{quantity}<button className="icon-btn" aria-label="Increase quantity" onClick={() => setQuantity(q => Math.min(999, q + 1))}>+</button></div></div><div className="card stack"><div className="title-sm">Refill request</div><p className="muted-note">I need to refill {selected.name} {selected.strength}, quantity {quantity}. Please confirm availability and price.{selected.rx ? ' I will provide a valid prescription.' : ''}</p><Btn onClick={async () => { try { await navigator.clipboard.writeText(`Refill request: ${selected.name} ${selected.strength}, quantity ${quantity}. Please confirm availability and price.`); say('Request copied') } catch { say('Copy is unavailable; select the request text instead') } }}>Copy request</Btn></div><div className="label">Pharmacy websites</div><div className="grid-3">{[['Apollo', 'cross', 'https://www.apollopharmacy.in/'], ['1mg', 'bolt', 'https://www.1mg.com/'], ['MedPlus', 'shop', 'https://www.medplusmart.com/']].map(([name, icon, url]) => <a key={name} className="shape-hex-wrap" href={url} target="_blank" rel="noreferrer"><div className="shape-hex-inner"><Sym name={icon} /><span className="title-sm">{name}</span></div></a>)}</div></>}</div>
  }
  function renderVoice() {
    const v = data.voice
    const alarmTime = nextAlarm?.snooze ? new Date(nextAlarm.snooze).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : nextAlarm ? timeLabel(nextAlarm.time) : '—'
    return <div className="stack">
      <h1 className="title-lg">Voice Alarm</h1>
      <div className="alarm-card stack">
        <div className="row"><span className="label">Next medicine alarm</span><span className={`alarm-state ${armed ? 'enabled' : ''}`}>{armed ? 'Sound on' : 'Sound off'}</span></div>
        <div className="alarm-clock"><Icon name="clock" /></div>
        <div className="alarm-time tabular">{alarmTime}</div>
        <div className="alarm-name break">{nextAlarm ? nextAlarm.name + ' · ' + nextAlarm.slot : 'No pending alarm'}</div>
        {!nextAlarm && <Btn onClick={() => go('/setup')}>Set medicine time</Btn>}
        <Btn variant="primary" disabled={arming || recording} onClick={enableAlarm}>{arming ? 'Enabling…' : armed ? 'Turn alarm sound off' : 'Enable alarm sound'}</Btn>
        <Btn disabled={recording || arming || voiceLoading} onClick={testAlarm}><Icon name={playing ? 'pause' : 'play'} />{playing ? 'Stop alarm' : 'Test alarm'}</Btn>
        <p className="muted-note">Keep this app open for alarms. Enable sound again after reloading.</p>
      </div>
      <section className="card stack">
        <div className="row"><h2 className="title-md">Your voice</h2><span className="badge">{voiceLoading ? 'Loading' : draftVoice ? 'Unsaved' : savedVoice ? 'Saved' : 'Default voice'}</span></div>
        <p className="muted-note">Record a familiar reminder (up to 60 seconds). Your recording plays after the alarm tone.</p>
        <div className="voice-recorder"><Wave playing={recording} /><button aria-label={recording ? 'Stop recording' : 'Record voice'} className={`studio-dial ${recording ? 'rec' : 'primary'}`} disabled={voiceLoading || savingVoice} onClick={toggleRecording}><Icon name="mic" /><span>{recording ? 'Stop' : 'Record'}</span></button><span className="meta">{recording ? 'Recording…' : 'Tap to record'}</span></div>
        {previewUrl && <audio aria-label="Recorded voice preview" controls src={previewUrl} className="voice-preview" />}
        {draftVoice && <Btn variant="primary" disabled={recording || savingVoice} onClick={saveRecording}>{savingVoice ? 'Saving…' : 'Save as alarm voice'}</Btn>}
        {(draftVoice || savedVoice) && <Btn disabled={recording || savingVoice} onClick={removeRecording}>{draftVoice ? 'Discard recording' : 'Delete saved recording'}</Btn>}
        <p className="muted-note">Saved recordings stay on this browser, even after reloading.</p>
      </section>
      <section className="card stack">
        <h2 className="title-md">Alarm settings</h2>
        <div className="label">Default voice language</div>
        <div className="seg seg-3">{Object.keys(languages).map(lang => <button key={lang} className={v.lang === lang ? 'active' : ''} onClick={() => { stopSpeech(); updateVoice({ lang }) }}>{lang}</button>)}</div>
        <div className="row"><span className="label">Volume</span><span className="tabular">{v.volume}%</span></div>
        <input aria-label="Volume" type="range" min="10" max="100" value={v.volume} onChange={e => updateVoice({ volume: +e.target.value })} />
        <div className="row"><span className="label">Voice repeats</span><div className="seg seg-3">{[1, 2, 3].map(n => <button key={n} className={v.repeat === n ? 'active' : ''} onClick={() => updateVoice({ repeat: n })}>{n}x</button>)}</div></div>
      </section>
      <div className="label">Active alarm slots</div>
      {slots.map(s => <div className="shape-ticket" key={s}><span className="title-sm">{s}</span><button role="switch" aria-checked={!!v.slots[s]} aria-label={s} className={`switch ${v.slots[s] ? 'on' : ''}`} onClick={() => updateVoice({ slots: { ...v.slots, [s]: !v.slots[s] } })}><span className="switch-knob" /></button></div>)}
      <p className="muted-note">Background and closed-app alarms are not available. Use your phone's alarm as a backup.</p>
    </div>
  }
  function renderSOS() {
    return <div className="stack">
      <div style={{ textAlign: 'center' }}><span className="label c-crimson">Emergency</span><h1 className="title-lg">SOS</h1></div>
      <div className="sos-ring-outer"><div className="sos-ring-mid"><a className="sos-core-btn" href="tel:112" aria-label="Call emergency number 112"><Icon name="shield" />112<span style={{ fontSize: 12 }}>Call</span></a></div></div>
      <p className="muted-note">112 opens the emergency phone dialer. Call 112 directly if this app is unavailable.</p>
      <h2 className="title-md">Family contacts</h2>
      {!data.contacts.length && <div className="card muted-note">Add a trusted contact to reach them on WhatsApp.</div>}
      {data.contacts.map(c => {
        const whatsapp = whatsappLink(c.phone)
        return <div key={c.id} className="card stack"><div className="row"><div className="break"><div className="title-sm">{c.name}</div><div className="meta">{c.phone}</div></div><button className="icon-btn" aria-label={'Remove ' + c.name} onClick={() => update({ contacts: data.contacts.filter(x => x.id !== c.id) })}><Icon name="trash" /></button></div>
          {whatsapp ? <a className="btn btn-whatsapp" href={whatsapp} target="_blank" rel="noopener noreferrer"><Icon name="sos" /> Open WhatsApp</a> : <p className="muted-note">Re-add this contact with its country code to use WhatsApp.</p>}
          <div className="grid-2"><a className="btn" href={'tel:' + (internationalPhone(c.phone) || c.phone)}>Phone call</a><a className="btn" href={smsLink(internationalPhone(c.phone) || c.phone)}>SMS</a></div></div>
      })}
      <p className="muted-note">Open WhatsApp, then tap its call icon. A website cannot place a WhatsApp call automatically. Phone call and SMS are available as backups.</p>
      <form className="card stack" onSubmit={saveContact}><Field label="Contact name" name="name" required maxLength={60} /><Field label="WhatsApp phone number" name="phone" type="tel" required placeholder="+91..." /><Btn variant="primary" type="submit">Add Contact</Btn></form>
    </div>
  }
  function renderFamily() {
    return <div className="stack"><div className="row"><h1 className="title-lg">Family Dashboard</h1><span className="badge">Local preview</span></div><p className="muted-note">Shows this browser's data only. Remote parent-child linking and alerts are not connected.</p><div className="grid-2"><div className="card shape-circle"><Ring pct={pct} label="Today" /></div><div className="stack"><div className="shape-chamfer-wrap"><div className="shape-chamfer-inner row"><div><div className="label">Low stock</div><div className="kpi c-amber">{low.length}</div></div><Sym name="box" tone="amber" /></div></div><div className="shape-ticket"><Sym name="heart" tone="sage" /><div><span className="label">Wellbeing</span><div className="title-sm">{data.mood || 'Not checked in'}</div></div></div></div></div><div className="card stack"><div className="title-md">Today's medicines</div>{meds.length ? meds.map(m => <div className="row" key={m.id}><span className="break">{m.name}</span><span className="badge">{m.status}</span></div>) : <p className="muted-note">No medicines added.</p>}</div><div className="card stack"><div className="title-md">Missed medicines</div>{missed.length ? missed.map(m => <div key={m.id} className="shape-ticket"><span className="break">{m.name}</span><span className="meta">{timeLabel(m.time)}</span></div>) : <p className="muted-note">No missed medicines recorded.</p>}</div><Btn onClick={() => go('/login')}>Login / Sign up preview</Btn><Btn onClick={() => go('/')}>About Ninaivu+</Btn></div>
  }
  const view = ({ '/': renderLanding, '/login': renderAuth, '/signup': renderAuth, '/setup': renderSetup, '/parent': renderHome, '/shop': renderShop, '/voice': renderVoice, '/sos': renderSOS, '/child': renderFamily })[path] || renderLanding
  return <main className="phone"><div className={`toast ${toast ? 'show' : ''}`} role="status">{toast}</div><div className="viewport" ref={viewport}>{storageError && <p role="alert" className="muted-note">Browser storage is unavailable. Changes may be lost.</p>}{view()}</div><nav className="bottom-nav" aria-label="Primary">{navItems.map(([route, label, icon]) => <button key={route} className={`nav-btn ${route === '/sos' ? 'sos' : ''} ${route === path || (route === '/parent' && path === '/setup') || (route === '/child' && ['/login','/signup'].includes(path)) ? 'active' : ''}`} onClick={() => go(route)}><Icon name={icon} /><span>{label}</span></button>)}</nav>{drawer && <div className="overlay" onClick={() => setDrawer(null)}><section className="drawer stack" role="dialog" aria-modal="true" aria-label={drawer.title} onClick={e => e.stopPropagation()}><div className="row"><h2 className="title-md">{drawer.title}</h2><button className="icon-btn" aria-label="Close" onClick={() => setDrawer(null)}>×</button></div><div className="tag-list">{drawer.details.map((detail, i) => <span className="tag" key={i}>{detail}</span>)}</div>{drawer.action && <Btn variant="primary" onClick={() => go(drawer.action)}>{drawer.button}</Btn>}</section></div>}{popup && <div className="overlay center" onClick={() => { setPopupId(null); stopSpeech() }}><section className="modal-box stack" role="dialog" aria-modal="true" aria-label="Medicine reminder" onClick={e => e.stopPropagation()}><div className="row"><span className="badge">{timeLabel(popup.time)}</span><button className="icon-btn" aria-label="Close reminder" onClick={() => { setPopupId(null); stopSpeech() }}>×</button></div><div className="alarm-clock alarm-clock-small"><Icon name="clock" /></div><div className="label">Medicine alarm</div><h2 className="title-lg break">{popup.name}</h2><div className="meta">{popup.strength} · {popup.qty} unit(s) · {popup.stock} left</div><div style={{ margin: 'auto' }}><button className="pulse-circle" aria-label={playing ? 'Stop voice' : 'Play voice'} onClick={() => playing ? stopSpeech() : (armed ? startAlarm(popup) : speak(popup))}><Icon name={playing ? 'pause' : 'play'} /></button></div><div style={{ margin: 'auto' }}><Wave playing={playing} /></div><div className="grid-2"><Btn variant="primary" disabled={popup.status === 'Taken'} onClick={() => mark(popup.id, 'Taken')}>Taken</Btn><Btn disabled={popup.status !== 'Pending'} onClick={() => { setData(old => ({ ...old, medicines: old.medicines.map(m => m.id === popup.id ? { ...m, snooze: Date.now() + 600000 } : m) })); setPopupId(null); stopSpeech(); say('Snoozed for 10 minutes') }}>+10 min</Btn></div></section></div>}</main>
}
export default function App() { return <BrowserRouter><AppContent /></BrowserRouter> }
