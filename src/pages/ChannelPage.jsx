
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Radio,
  Play,
  Video,
  LoaderCircle
} from 'lucide-react'
import { supabase } from '../lib/supabase'

function validYouTubeId(value) {
  return typeof value === 'string' &&
    /^[A-Za-z0-9_-]{11}$/.test(value)
}

function safeExternalUrl(value) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' ? url.href : null
  } catch {
    return null
  }
}

export default function ChannelPage() {
  const { slug } = useParams()
  const [channel, setChannel] = useState(null)
  const [replays, setReplays] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    async function loadChannel() {
      if (!supabase) {
        setError('Supabase is not configured.')
        setLoading(false)
        return
      }

      const { data: channelData, error: channelError } = await supabase
        .from('channels')
        .select('id, name, slug, description, is_live, created_at')
        .eq('slug', slug)
        .eq('is_public', true)
        .maybeSingle()

      if (!active) return

      if (channelError) {
        setError(channelError.message)
        setLoading(false)
        return
      }

      if (!channelData) {
        setChannel(null)
        setLoading(false)
        return
      }

      setChannel(channelData)

      const { data: replayData, error: replayError } = await supabase
        .from('replays')
        .select('id, provider, title, youtube_video_id, external_replay_url, created_at')
        .eq('channel_id', channelData.id)
        .eq('is_published', true)
        .order('created_at', { ascending: false })

      if (!active) return

      if (replayError) {
        setError(replayError.message)
      } else {
        setReplays(replayData || [])
      }

      setLoading(false)
    }

    loadChannel()

    return () => {
      active = false
    }
  }, [slug])

  if (loading) {
    return (
      <div className="directory-message">
        <LoaderCircle className="spin" size={24} />
        <span>Loading channel...</span>
      </div>
    )
  }

  if (error) {
    return (
      <div className="directory-empty">
        <h2>Unable to load channel</h2>
        <p>{error}</p>
        <Link to="/channels" className="button button-outline">
          Back to creators
        </Link>
      </div>
    )
  }

  if (!channel) {
    return (
      <div className="directory-empty">
        <h2>Channel not found</h2>
        <p>This channel may be private or no longer available.</p>
        <Link to="/channels" className="button button-primary">
          Browse creators
        </Link>
      </div>
    )
  }

  return (
    <section className="page-section">
      <Link to="/channels" className="back-link">
        <ArrowLeft size={17} /> Back to creators
      </Link>

      <div className="channel-profile-card">
        <div className="channel-profile-avatar">
          {channel.name.slice(0, 1).toUpperCase()}
        </div>

        <div className="channel-profile-info">
          <div className="channel-status">
            {channel.is_live ? (
              <span className="creator-live">
                <span className="online-dot" /> LIVE
              </span>
            ) : (
              <span className="creator-offline">OFFLINE</span>
            )}
          </div>

          <h1>{channel.name}</h1>
          <p>{channel.description || 'Welcome to this creator channel.'}</p>
          <span className="channel-slug">modz4u.com/channels/{channel.slug}</span>
        </div>
      </div>

      <div className="replay-heading">
        <div>
          <span className="eyebrow">CHANNEL CONTENT</span>
          <h2>Published Replays</h2>
          <p>Watch this creator's available recordings.</p>
        </div>
        <Video size={25} />
      </div>

      {replays.length === 0 ? (
        <div className="directory-empty">
          <Play size={32} />
          <h2>No published replays</h2>
          <p>Recordings will appear here when the creator publishes them.</p>
        </div>
      ) : (
        <div className="replay-grid">
          {replays.map(replay => {
            const youtubeId =
              replay.provider === 'youtube' &&
              validYouTubeId(replay.youtube_video_id)
                ? replay.youtube_video_id
                : null

            const externalUrl = safeExternalUrl(replay.external_replay_url)

            return (
              <article className="replay-card" key={replay.id}>
                {youtubeId ? (
                  <div className="replay-video">
                    <iframe
                      src={`https://www.youtube-nocookie.com/embed/${youtubeId}`}
                      title={replay.title}
                      loading="lazy"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      referrerPolicy="strict-origin-when-cross-origin"
                      allowFullScreen
                    />
                  </div>
                ) : (
                  <div className="replay-placeholder">
                    <Radio size={32} />
                    <span>{replay.provider.toUpperCase()} REPLAY</span>
                    {externalUrl && (
                      <a
                        href={externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="button button-outline"
                      >
                        Watch recording
                      </a>
                    )}
                  </div>
                )}

                <div className="replay-card-info">
                  <span className="replay-provider">
                    {replay.provider.toUpperCase()}
                  </span>
                  <h3>{replay.title}</h3>
                  <span className="replay-date">
                    {new Date(replay.created_at).toLocaleDateString()}
                  </span>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
