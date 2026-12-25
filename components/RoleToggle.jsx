export default function RoleToggle({ role, setRole }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {['parent', 'child'].map((item) => (
        <button key={item} type="button" onClick={() => setRole(item)} className={`rounded-xl border-2 border-primary py-3 font-semibold capitalize ${role === item ? 'bg-primary text-white' : 'bg-white'}`}>{item}</button>
      ))}
    </div>
  )
}
