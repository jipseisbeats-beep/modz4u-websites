import { useState } from 'react'
import { Save, ShieldCheck, Mail } from 'lucide-react'
import { useAuth } from '../lib/AuthContext'
import { supabase } from '../lib/supabase'
export default function Settings() {
  const { user, profile, refreshProfile } = useAuth()
  const [name, setName] = useState(profile?.display_name || '')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  async function save(e) { e.preventDefault(); setBusy(true); setMessage(''); setError(''); const { error: updateError } = await supabase.from('profiles').update({ display_name: name.trim() }).eq('id', user.id); if (updateError) setError(updateError.message); else { setMessage('Profile updated successfully.'); await refreshProfile() } setBusy(false) }
  return <><div className="page-title-row"><div><div className="eyebrow">PREFERENCES</div><h1>Account settings</h1><p className="muted">Manage your personal account information.</p></div></div><div className="settings-layout"><section className="panel"><div className="panel-heading"><div><h2>Profile information</h2><p>Update the name shown in your workspace.</p></div></div><form className="stack-form" onSubmit={save}><label>Display name<input value={name} onChange={e => setName(e.target.value)} required maxLength={40}/></label><label>Email address<div className="input-static"><Mail size={16}/>{user.email}</div><span className="field-hint">Email changes are managed through your authentication provider.</span></label>{error && <div className="alert alert-error">{error}</div>}{message && <div className="alert alert-success">{message}</div>}<button className="button button-primary" disabled={busy}><Save size={16}/>{busy ? 'Saving…' : 'Save changes'}</button></form></section><section className="panel"><div className="panel-heading"><div><h2>Security</h2><p>Authentication and account protection.</p></div><ShieldCheck size={19}/></div><div className="security-item"><ShieldCheck size={19}/><div><b>Managed authentication</b><p>Your sign-in is handled by Supabase Auth. Passwords are not stored by this website.</p></div></div><div className="security-item"><Mail size={19}/><div><b>Email confirmation</b><p>Enable email confirmation in your Supabase project before opening registration to the public.</p></div></div></section></div></>
}
