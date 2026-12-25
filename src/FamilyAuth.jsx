import { useState } from 'react'
import { supabase } from './supabaseClient'

export default function FamilyAuth({ signup, go, session }) {
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const submit = async e => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    setBusy(true)
    setNotice('')
    try {
      const credentials = { email: String(form.get('email')).trim(), password: String(form.get('password')) }
      const result = signup
        ? await supabase.auth.signUp({ ...credentials, options: { emailRedirectTo: window.location.origin + '/child' } })
        : await supabase.auth.signInWithPassword(credentials)
      if (result.error) throw result.error
      if (result.data.session) go('/child')
      else setNotice('Check your email for the confirmation link. Then return to Family and sign in.')
    } catch (error) { setNotice(error.message || 'Could not connect. Try again.') }
    finally { setBusy(false) }
  }
  return <section className="stack">
    <h1 className="title-lg">{signup ? 'Create account' : 'Family sign in'}</h1>
    {session ? <><p className="muted-note">Signed in as {session.user.email}</p><button className="btn btn-primary" onClick={() => go('/child')}>Open family chat</button></> : <>
      <div className="seg seg-2"><button className={!signup ? 'active' : ''} onClick={() => go('/login')}>Login</button><button className={signup ? 'active' : ''} onClick={() => go('/signup')}>Sign up</button></div>
      <form className="card stack" onSubmit={submit}>
        <label className="form-field"><span>Email</span><input className="input" name="email" type="email" autoComplete="email" required /></label>
        <label className="form-field"><span>Password</span><input className="input" name="password" type="password" autoComplete={signup ? 'new-password' : 'current-password'} minLength={6} required /></label>
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Please wait…' : signup ? 'Create account' : 'Sign in'}</button>
        {notice && <p className="muted-note" role="status">{notice}</p>}
      </form>
      <p className="muted-note">Your medicine reminders remain on this device. Your account is used for family chat and live medicine lookup.</p>
    </>}
  </section>
}
