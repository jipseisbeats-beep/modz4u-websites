import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Radio, ShieldCheck, UserRound, Plus, Clock3, CircleDot } from 'lucide-react'
import { useAuth } from '../lib/AuthContext'
import { supabase } from '../lib/supabase'

export default function Dashboard() {
  const { user, profile } = useAuth()
  const [channels, setChannels] = useState([])
  const [loading, setLoading] = useState(true)
  useEffect(() => { let alive = true; supabase.from('channels').select('id,name,slug,description,is_live,created_at').eq('owner_id', user.id).order('created_at', { ascending: false }).then(({ data }) => { if (alive) { setChannels(data || []); setLoading(false) } }); return () => { alive = false } }, [user.id])
  const display = profile?.display_name || user.email?.split('@')[0] || 'Creator'
  return <><div className="page-title-row"><div><div className="eyebrow">YOUR WORKSPACE</div><h1>Welcome back, {display}.</h1><p className="muted">Here's what's happening with your Modz 4 U account.</p></div><Link to="/broadcaster" className="button button-primary"><Plus size={17}/> Creator tools</Link></div>
    <div className="dashboard-grid"><div className="metric-card"><div className="metric-top"><span>YOUR CHANNELS</span><Radio size={18}/></div><strong>{loading ? '—' : channels.length}</strong><small>Channels you manage</small></div><div className="metric-card"><div className="metric-top"><span>LIVE STATUS</span><CircleDot size={18}/></div><strong>{channels.some(c => c.is_live) ? 'LIVE' : 'OFFLINE'}</strong><small>Streaming server not connected</small></div><div className="metric-card"><div className="metric-top"><span>ACCOUNT</span><ShieldCheck size={18}/></div><strong>ACTIVE</strong><small>Signed in securely</small></div></div>
    <div className="content-grid"><section className="panel"><div className="panel-heading"><div><h2>Your channels</h2><p>Manage the channels linked to your account.</p></div><Link to="/broadcaster" className="text-link">Manage <ArrowUpRight size={15}/></Link></div>{loading ? <div className="empty-state">Loading channels…</div> : channels.length ? <div className="channel-list">{channels.map(c => <div className="channel-row" key={c.id}><div className="channel-avatar"><Radio/></div><div className="channel-info"><b>{c.name}</b><small>/{c.slug}</small></div><span className={`status-pill ${c.is_live ? 'status-live' : ''}`}>{c.is_live ? 'LIVE' : 'OFFLINE'}</span></div>)}</div> : <div className="empty-state"><div className="empty-icon"><Radio size={25}/></div><b>No channels yet</b><p>Create your first channel to start setting up your broadcaster workspace.</p><Link to="/broadcaster" className="button button-outline button-small">Create a channel <ArrowUpRight size={15}/></Link></div>}</section>
      <section className="panel"><div className="panel-heading"><div><h2>Account overview</h2><p>Your account information.</p></div><UserRound size={18}/></div><div className="detail-list"><div><span>Email</span><b>{user.email}</b></div><div><span>Display name</span><b>{display}</b></div><div><span>Member since</span><b>{new Date(user.created_at).toLocaleDateString()}</b></div></div><Link to="/settings" className="settings-link">Account settings <ArrowUpRight size={15}/></Link></section></div>
    <div className="notice-card"><Clock3 size={19}/><div><b>Streaming infrastructure is a separate service</b><p>Your website and account system work independently. RTMP ingest and live playback will be connected when your streaming server is deployed.</p></div></div>
  </>
}
