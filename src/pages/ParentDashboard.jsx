import { useState } from 'react'

const sample = [
  { id: 1, name: 'Medicine A', time: '8:00 AM', status: 'pending' },
  { id: 2, name: 'Medicine B', time: '8:00 PM', status: 'pending' },
]

export default function ParentDashboard() {
  const [medicines, setMedicines] = useState(sample)
  const [mood, setMood] = useState('')
  function updateStatus(id, status) {
    setMedicines(medicines.map((m) => (m.id === id ? { ...m, status } : m)))
  }
  return (
    <main className="mx-auto max-w-xl space-y-6 p-6">
      <h1 className="text-3xl font-bold text-primary">Today's Medicines</h1>
      {medicines.map((m) => (
        <div key={m.id} className="rounded-2xl bg-white p-5 shadow-sm">
          <h2 className="text-2xl font-bold">{m.name}</h2>
          <p>{m.time} · <span className="capitalize">{m.status}</span></p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <button onClick={() => updateStatus(m.id, 'taken')} className="rounded-xl bg-primary py-4 font-semibold text-white">Taken</button>
            <button onClick={() => updateStatus(m.id, 'missed')} className="rounded-xl border-2 border-primary py-4 font-semibold">Missed</button>
          </div>
        </div>
      ))}
      <section className="rounded-2xl bg-white p-5 shadow-sm">
        <h2 className="text-2xl font-bold">How are you feeling?</h2>
        <div className="mt-4 grid grid-cols-3 gap-3">
          {['Good', 'Okay', 'Unwell'].map((item) => (
            <button key={item} onClick={() => setMood(item)} className={`rounded-xl border-2 border-primary py-4 font-semibold ${mood === item ? 'bg-primary text-white' : ''}`}>{item}</button>
          ))}
        </div>
      </section>
      <a href="tel:112" className="block rounded-2xl bg-red-600 py-5 text-center text-2xl font-bold text-white">SOS: Call 112</a>
    </main>
  )
}
