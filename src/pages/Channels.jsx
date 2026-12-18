
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Radio, Users, ArrowRight, Search, LoaderCircle } from 'lucide-react'
import { supabase } from '../lib/supabase'

export default function Channels() {
  const [channels, setChannels] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')

  useEffect(() => {
    let active = true

    async function loadChannels() {
      if (!supabase) {
        setError('Supabase is not configured.')
        setLoading(false)
        return
      }

      const { data, error } = await supabase
        .from('channels')
        .select('id, name, slug, description, is_live, created_at')
        .eq('is_public', true)
        .order('is_live', { ascending: false })
        .order('created_at', { ascending: false })

      if (!active) return

      if (error) {
        setError(error.message)
      } else {
        setChannels(data || [])
      }

      setLoading(false)
    }

    loadChannels()

    return () => {
      active = false
    }
  }, [])

  const filteredChannels = channels.filter(channel => {
    const query = search.trim().toLowerCase()
    return (
      channel.name.toLowerCase().includes(query) ||
      (channel.description || '').toLowerCase().includes(query)
    )
  })

  return (
    <section className="page-section">
      <div className="page-heading">
        <div>
          <span className="eyebrow">MODZ 4 U COMMUNITY</span>
          <h1>Creator Directory</h1>
          <p>Discover creators and watch their published content.</p>
        </div>
        <div className="directory-count">
          <Users size={17} />
          <span>{channels.length} creators</span>
        </div>
      </div>

      <div className="directory-search">
        <Search size={19} />
        <input
          value={search}
          onChange={event => setSearch(event.target.value)}
          placeholder="Search creators..."
          aria-label="Search creators"
        />
      </div>

      {loading && (
        <div className="directory-message">
          <LoaderCircle className="spin" size={24} />
          <span>Loading creators...</span>
        </div>
      )}

      {!loading && error && (
        <div className="directory-message error-message">
          <p>Unable to load creators: {error}</p>
        </div>
      )}

      {!loading && !error && filteredChannels.length === 0 && (
        <div className="directory-empty">
          <Users size={32} />
          <h2>No creators found</h2>
          <p>
            {search
              ? 'Try another search.'
              : 'Public creator channels will appear here.'}
          </p>
        </div>
      )}

      {!loading && !error && filteredChannels.length > 0 && (
        <div className="creator-grid">
          {filteredChannels.map(channel => (
            <article className="creator-card" key={channel.id}>
              <div className="creator-card-top">
                <div className="creator-avatar">
                  {channel.name.slice(0, 1).toUpperCase()}
                </div>

                {channel.is_live ? (
                  <span className="creator-live">
                    <span className="online-dot" />
                    LIVE
                  </span>
                ) : (
                  <span className="creator-offline">OFFLINE</span>
                )}
              </div>

              <h2>{channel.name}</h2>

              <p className="creator-description">
                {channel.description || 'No channel description yet.'}
              </p>

              <Link
                className="button button-outline creator-view-button"
                to={`/channels/${encodeURIComponent(channel.slug)}`}
              >
                View channel <ArrowRight size={16} />
              </Link>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
