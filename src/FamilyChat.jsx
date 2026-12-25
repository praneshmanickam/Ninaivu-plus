import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from './supabaseClient'

export function SendIcon() { return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m22 2-7 20-4-9-9-4 20-7Z"/><path d="M22 2 11 13"/></svg> }

export default function FamilyChat({ auth, go }) {
  const { session, loading } = auth
  const userId = session?.user.id
  const [groups, setGroups] = useState([])
  const [groupId, setGroupId] = useState('')
  const [members, setMembers] = useState([])
  const [messages, setMessages] = useState([])
  const [mode, setMode] = useState('')
  const [invite, setInvite] = useState('')
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [sync, setSync] = useState('')
  const [ready, setReady] = useState(false)
  const history = useRef(null)
  const active = useRef('')
  const group = groups.find(g => g.id === groupId)
  const reloadGroups = useCallback(async preferred => {
    if (!userId) return
    const { data, error } = await supabase.from('ninaivu_groups').select('id,name,owner_id').order('created_at')
    if (error) { setError('Family chat database is not ready. Ask the administrator to run the setup SQL.'); return }
    setGroups(data)
    setGroupId(old => data.some(g => g.id === preferred) ? preferred : data.some(g => g.id === old) ? old : data[0]?.id || '')
    setReady(true)
  }, [userId])
  useEffect(() => {
    setGroups([]); setGroupId(''); setMembers([]); setMessages([]); setInvite(''); setDraft(''); setMode(''); setReady(false); setError('')
    if (!userId) return
    reloadGroups()
  }, [userId, reloadGroups])
  useEffect(() => {
    active.current = groupId
    setMessages([]); setMembers([]); setInvite(''); setDraft(''); setSync('')
    if (!userId || !groupId) return
    let alive = true
    let requestNumber = 0
    const refresh = async () => {
      const request = ++requestNumber
      const [memberResult, messageResult] = await Promise.all([
        supabase.from('ninaivu_group_members').select('user_id,display_name').eq('group_id', groupId),
        supabase.from('ninaivu_messages').select('id,sender_id,body,created_at').eq('group_id', groupId).order('created_at', { ascending: false }).order('id', { ascending: false }).limit(100)
      ])
      if (!alive || request !== requestNumber) return
      if (memberResult.error || messageResult.error || !memberResult.data.some(m => m.user_id === userId)) {
        setMessages([]); setMembers([]); setSync('Chat unavailable'); return
      }
      setMembers(memberResult.data)
      setMessages([...messageResult.data].reverse())
      setSync('Updated')
    }
    refresh()
    const channel = supabase.channel('family-' + groupId).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'ninaivu_messages', filter: 'group_id=eq.' + groupId }, refresh).subscribe(status => {
      if (alive && status === 'SUBSCRIBED') refresh()
    })
    const timer = setInterval(refresh, 8000)
    return () => { alive = false; clearInterval(timer); supabase.removeChannel(channel) }
  }, [groupId, userId])
  useEffect(() => { if (history.current) history.current.scrollTop = history.current.scrollHeight }, [messages.at(-1)?.id, groupId])
  const groupAction = async e => {
    e.preventDefault()
    const values = new FormData(e.currentTarget)
    const name = String(values.get('name')).trim()
    const target = String(values.get('target')).trim()
    if (mode === 'join' && !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(target)) { setError('Enter a valid invite code.'); return }
    setBusy(true); setError('')
    try {
      const { data, error } = await supabase.rpc(mode === 'join' ? 'ninaivu_join_group' : 'ninaivu_create_group', mode === 'join' ? { invite_code: target, member_name: name } : { group_name: target, member_name: name })
      if (error) throw error
      await reloadGroups(data)
      setMode('')
    } catch (err) { setError(err.message || 'Could not save group.') }
    finally { setBusy(false) }
  }
  const makeInvite = async () => {
    setBusy(true); setError('')
    try {
      const { data, error } = await supabase.rpc('ninaivu_create_invite', { target_group: groupId })
      if (error) throw error
      if (active.current === groupId) setInvite(data)
    } catch (err) { setError(err.message || 'Could not create invite.') }
    finally { setBusy(false) }
  }
  const send = async e => {
    e.preventDefault()
    if (!draft.trim() || busy || !groupId || !members.some(m => m.user_id === userId)) return
    const body = draft.trim()
    setBusy(true); setError('')
    try {
      const { data, error } = await supabase.from('ninaivu_messages').insert({ group_id: groupId, sender_id: userId, body }).select('id,sender_id,body,created_at').single()
      if (error) throw error
      if (active.current === groupId) {
        setMessages(old => old.some(m => m.id === data.id) ? old : [...old, data].slice(-100))
        setDraft('')
      }
    } catch (err) { setError(err.message || 'Message not sent. Try again.') }
    finally { setBusy(false) }
  }
  const leave = async member => {
    if (!window.confirm(member === userId ? 'Leave this group?' : 'Remove this member?')) return
    setBusy(true); setError('')
    try {
      const { error } = await supabase.from('ninaivu_group_members').delete().eq('group_id', groupId).eq('user_id', member)
      if (error) throw error
      if (member === userId) await reloadGroups()
      else setMembers(old => old.filter(m => m.user_id !== member))
    } catch (err) { setError(err.message || 'Could not update membership.') }
    finally { setBusy(false) }
  }
  const signOut = async () => {
    const { error } = await supabase.auth.signOut()
    if (error) setError(error.message)
  }
  if (!supabase) return <section className="card stack"><h2 className="title-md">Family group chat</h2><p className="muted-note">Connect the Ninaivu+ Supabase project to enable sign-in and shared messages. Your existing medicine reminders still work locally.</p></section>
  if (loading) return <p className="muted-note">Checking your account…</p>
  if (!session) return <section className="card stack"><h2 className="title-md">Family group chat</h2><p className="muted-note">Create a private family group or join using an invite code.</p><button className="btn btn-primary" onClick={() => go('/login')}>Sign in</button><button className="btn" onClick={() => go('/signup')}>Create account</button></section>
  return <section className="stack">
    <div className="row"><h2 className="title-md">Family group chat</h2><button className="btn btn-sm" onClick={signOut}>Sign out</button></div>
    {error && <p className="chat-error" role="alert">{error}</p>}
    {!ready && <button className="btn" onClick={() => reloadGroups()}>Refresh groups</button>}
    {ready && <>
      {groups.length > 0 && <label className="form-field"><span>Your groups</span><select className="input" value={groupId} onChange={e => { setGroupId(e.target.value); setError(''); setMode('') }}>{groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}</select></label>}
      <div className="grid-2"><button className="btn" onClick={() => setMode(mode === 'create' ? '' : 'create')}>New group</button><button className="btn" onClick={() => setMode(mode === 'join' ? '' : 'join')}>Join group</button></div>
      {mode && <form className="card stack" key={mode} onSubmit={groupAction}><label className="form-field"><span>{mode === 'join' ? 'Invite code' : 'Group name'}</span><input className="input" name="target" maxLength={60} required /></label><label className="form-field"><span>Your name in this group</span><input className="input" name="name" maxLength={50} required /></label><button className="btn btn-primary" disabled={busy}>{mode === 'join' ? 'Join family' : 'Create group'}</button></form>}
      {group && <div className="family-chat chat-panel">
        <div className="family-chat-header"><h3 className="title-md break">{group.name}</h3><span className="meta">{members.length} members · {sync || 'Connecting…'}</span></div>
        <div ref={history} className="chat-history family-history" role="log" aria-live="polite" aria-label="Family messages">
          {!messages.length && <p className="muted-note">{sync === 'Updated' ? 'No messages yet. Say hello!' : 'Waiting for messages…'}</p>}
          {messages.map(m => <div key={m.id} className={'chat-bubble ' + (m.sender_id === userId ? 'user' : 'guide')}><strong className="chat-author">{m.sender_id === userId ? 'You' : members.find(x => x.user_id === m.sender_id)?.display_name || 'Former member'}</strong><div>{m.body}</div><time className="chat-time" dateTime={m.created_at}>{new Date(m.created_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</time></div>)}
        </div>
        <form className="chat-composer" onSubmit={send}><input aria-label="Family message" placeholder="Message family…" maxLength={2000} value={draft} onChange={e => setDraft(e.target.value)} disabled={busy || !members.some(m => m.user_id === userId)} /><button className="chat-send" aria-label="Send family message" disabled={!draft.trim() || busy || !members.some(m => m.user_id === userId)}><SendIcon /></button></form>
        <details><summary>Members and invites</summary><div className="stack member-list">{members.map(m => <div className="row" key={m.user_id}><span className="break">{m.display_name}{m.user_id === group.owner_id ? ' (owner)' : ''}</span>{group.owner_id === userId && m.user_id !== userId && <button className="btn btn-sm" disabled={busy} onClick={() => leave(m.user_id)}>Remove</button>}</div>)}
          {group.owner_id === userId ? <><button className="btn" disabled={busy} onClick={makeInvite}>Create invite code</button>{invite && <><p className="muted-note">Share privately. This code works once and expires in 24 hours.</p><input className="input" readOnly aria-label="Invite code" value={invite} onFocus={e => e.target.select()} /><button className="btn btn-sm" onClick={async () => { try { await navigator.clipboard.writeText(invite) } catch { setError('Select the invite code and copy it.') } }}>Copy invite code</button></>}</> : <button className="btn" disabled={busy} onClick={() => leave(userId)}>Leave group</button>}
        </div></details>
      </div>}
      <p className="muted-note">Only group members can read messages. This chat is not end-to-end encrypted. Avoid sharing medical records or other sensitive details.</p>
    </>}
  </section>
}
