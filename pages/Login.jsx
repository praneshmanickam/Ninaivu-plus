import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import RoleToggle from '../components/RoleToggle'

export default function Login() {
  const [role, setRole] = useState('parent')
  const navigate = useNavigate()
  function handleSubmit(event) {
    event.preventDefault()
    navigate(`/${role}`)
  }
  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <form onSubmit={handleSubmit} className="w-full max-w-md space-y-4 rounded-3xl bg-white p-8 shadow">
        <h1 className="text-3xl font-bold text-primary">Login</h1>
        <RoleToggle role={role} setRole={setRole} />
        <input type="email" placeholder="Email" required className="w-full rounded-xl border p-4" />
        <input type="password" placeholder="Password" required className="w-full rounded-xl border p-4" />
        <button className="w-full rounded-xl bg-primary py-4 font-semibold text-white">Login</button>
        <p className="text-center">New here? <Link to="/signup" className="font-semibold underline">Sign up</Link></p>
      </form>
    </main>
  )
}
