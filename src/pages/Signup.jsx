import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import RoleToggle from '../components/RoleToggle'

export default function Signup() {
  const [role, setRole] = useState('parent')
  const navigate = useNavigate()
  function handleSubmit(event) {
    event.preventDefault()
    navigate(`/${role}`)
  }
  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <form onSubmit={handleSubmit} className="w-full max-w-md space-y-4 rounded-3xl bg-white p-8 shadow">
        <h1 className="text-3xl font-bold text-primary">Create Account</h1>
        <RoleToggle role={role} setRole={setRole} />
        <input placeholder="Full name" required className="w-full rounded-xl border p-4" />
        <input type="email" placeholder="Email" required className="w-full rounded-xl border p-4" />
        <input type="password" placeholder="Password" minLength={6} required className="w-full rounded-xl border p-4" />
        <button className="w-full rounded-xl bg-primary py-4 font-semibold text-white">Sign Up</button>
        <p className="text-center">Have an account? <Link to="/login" className="font-semibold underline">Login</Link></p>
      </form>
    </main>
  )
}
