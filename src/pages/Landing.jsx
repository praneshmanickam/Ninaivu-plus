import { Link } from 'react-router-dom'

const features = [
  { title: 'Medicine Reminders', text: 'Timely reminders so no dose is missed.' },
  { title: 'Daily Check-in', text: 'Share how you feel in a single tap.' },
  { title: 'Family Connect', text: 'Children can stay updated from anywhere.' },
  { title: 'Emergency SOS', text: 'Reach your emergency contact quickly.' },
]

export default function Landing() {
  return (
    <main className="min-h-screen mx-auto max-w-5xl p-6">
      <header className="flex items-center justify-between">
        <span className="text-2xl font-bold text-primary">Ninaivu+</span>
        <Link to="/login" className="font-semibold">Login</Link>
      </header>
      <section className="py-16 text-center">
        <h1 className="text-4xl font-bold sm:text-6xl">Never forget. Always care.</h1>
        <p className="mt-4 text-xl">Helping families care for their parents, near or far.</p>
        <Link to="/signup" className="mt-8 inline-block rounded-2xl bg-primary px-8 py-4 text-xl font-semibold text-white hover:bg-secondary">Get Started</Link>
      </section>
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {features.map((feature) => (
          <div key={feature.title} className="rounded-2xl bg-white p-6 shadow-sm">
            <h2 className="text-xl font-bold text-primary">{feature.title}</h2>
            <p className="mt-2">{feature.text}</p>
          </div>
        ))}
      </section>
    </main>
  )
}
