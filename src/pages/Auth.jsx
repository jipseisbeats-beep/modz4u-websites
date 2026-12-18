import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, LockKeyhole, Mail, UserRound, ArrowRight } from 'lucide-react'
import { supabase, isSupabaseConfigured } from '../lib/supabase'
import Brand from '../components/Brand'

export default function Auth({ mode }) {
  const isRegister = mode === 'register'
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const navigate = useNavigate()

  async function submit(e) {
    e.preventDefault(); setError(''); setMessage('')
    if (!isSupabaseConfigured) { setError('Connect your Supabase project first. Follow the setup guide in README.md.'); return }
    if (password.length < 8) { setError('Password must be at least 8 characters.'); return }
    setBusy(true)
    try {
      if (isRegister) {
        const { data, error: authError } = await supabase.auth.signUp({ email, password, options: { data: { display_name: name.trim() } } })
        if (authError) throw authError
        if (data.session) navigate('/dashboard')
        else setMessage('Account created. Check your email for the confirmation link, then sign in.')
      } else {
        const { error: authError } = await supabase.auth.signInWithPassword({ email, password })
        if (authError) throw authError
        navigate('/dashboard')
      }
    } catch (err) { setError(err.message || 'Something went wrong.') }
    finally { setBusy(false) }
  }
  return <div className="auth-wrap"><div className="auth-brand"><Brand/></div><div className="auth-card"><div className="auth-symbol"><LockKeyhole size={24}/></div><div className="eyebrow">MODZ 4 U ACCOUNT</div><h1>{isRegister ? 'Create your account' : 'Welcome back'}</h1><p className="muted">{isRegister ? 'Join the Modz 4 U creator community.' : 'Sign in to access your streaming workspace.'}</p>
    <form onSubmit={submit} className="auth-form">{isRegister && <label>Display name<div className="input-wrap"><UserRound size={17}/><input value={name} onChange={e => setName(e.target.value)} placeholder="Your name" required maxLength={40}/></div></label>}<label>Email address<div className="input-wrap"><Mail size={17}/><input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" required autoComplete="email"/></div></label><label>Password<div className="input-wrap"><LockKeyhole size={17}/><input type={showPassword ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 8 characters" required minLength={8} autoComplete={isRegister ? 'new-password' : 'current-password'}/><button type="button" className="reveal-button" onClick={() => setShowPassword(!showPassword)} aria-label="Toggle password visibility">{showPassword ? <EyeOff size={17}/> : <Eye size={17}/>}</button></div></label>
      {error && <div className="alert alert-error">{error}</div>}{message && <div className="alert alert-success">{message}</div>}
      <button className="button button-primary auth-submit" disabled={busy}>{busy ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'}<ArrowRight size={17}/></button>
    </form><div className="auth-switch">{isRegister ? 'Already have an account?' : "Don't have an account?"} <Link to={isRegister ? '/login' : '/register'}>{isRegister ? 'Sign in' : 'Create one'}</Link></div><div className="auth-foot">Protected account authentication powered by Supabase.</div>
  </div><Link to="/" className="back-home">← Back to home</Link></div>
}
