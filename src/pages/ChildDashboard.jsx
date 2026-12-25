const summary = [
  { label: 'Medicines taken', value: '1 of 2' },
  { label: 'Missed', value: '0' },
  { label: "Today's check-in", value: 'Good' },
]

export default function ChildDashboard() {
  return (
    <main className="mx-auto max-w-3xl p-6">
      <h1 className="text-3xl font-bold text-primary">Family Dashboard</h1>
      <p className="mt-1">Sample data</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {summary.map((item) => (
          <div key={item.label} className="rounded-2xl bg-white p-5 shadow-sm">
            <p>{item.label}</p>
            <p className="mt-2 text-3xl font-bold">{item.value}</p>
          </div>
        ))}
      </div>
    </main>
  )
}
