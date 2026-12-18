
import { useEffect, useState } from 'react'
import {
  Radio, Plus, Copy, Check, Info, Trash2,
  ExternalLink, Eye, EyeOff, Save, ShieldCheck
} from 'lucide-react'
import { useAuth } from '../lib/AuthContext'
import { supabase } from '../lib/supabase'

const PROVIDERS = [
  {
    id: 'youtube',
    name: 'YouTube Live',
    description: 'Stream through YouTube Studio.'
  },
  {
    id: 'kick',
    name: 'Kick',
    description: 'Stream through Kick and OBS.'
  },
  {
    id: 'tiktok',
    name: 'TikTok LIVE',
    description: 'Use the server URL supplied for your LIVE session.'
  },
  {
    id: '100ms',
    name: '100ms',
    description: 'Use your 100ms room RTMP details.'
  }
]

const KICK_URL =
  'rtmps://fa723fc1b171.global-contribute.live-video.net:443/app'

export default function Broadcaster() {
  const { user } = useAuth()

  // Channel state
  const [channels, setChannels] = useState([])
  const [selectedChannelId, setSelectedChannelId] = useState('')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')

  // Streaming provider state
  const [provider, setProvider] = useState('youtube')
  const [ingestUrl, setIngestUrl] = useState('')
  const [watchUrl, setWatchUrl] = useState('')
  const [streamKey, setStreamKey] = useState('')
  const [showKey, setShowKey] = useState(false)

  // Separate stream details
  const [streamTitle, setStreamTitle] = useState('')
  const [streamDescription, setStreamDescription] = useState('')

  // Interface state
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [copied, setCopied] = useState('')

  const selectedProvider = PROVIDERS.find(
    item => item.id === provider
  )

  // Load the user's channels
  async function loadChannels() {
    if (!supabase || !user?.id) return

    setLoading(true)

    const { data, error: loadError } = await supabase
      .from('channels')
      .select('*')
      .eq('owner_id', user.id)
      .order('created_at', { ascending: false })

    if (loadError) {
      setError(loadError.message)
    } else {
      const items = data || []

      setChannels(items)

      setSelectedChannelId(current =>
        items.some(channel => channel.id === current)
          ? current
          : items[0]?.id || ''
      )
    }

    setLoading(false)
  }

  useEffect(() => {
    loadChannels()
  }, [user?.id])

  // Load settings when the channel or provider changes
  useEffect(() => {
    let active = true

    async function loadProviderSettings() {
      setError('')
      setSuccess('')

      setIngestUrl(provider === 'kick' ? KICK_URL : '')
      setWatchUrl('')
      setStreamKey('')
      setShowKey(false)
      setStreamTitle('')
      setStreamDescription('')

      if (!supabase || !selectedChannelId) return

      const { data, error: settingsError } = await supabase
        .from('channel_stream_settings')
        .select('*')
        .eq('channel_id', selectedChannelId)
        .eq('provider', provider)
        .maybeSingle()

      if (!active) return

      if (settingsError) {
        setError(settingsError.message)
        return
      }

      if (data) {
        setIngestUrl(
          data.ingest_url ||
          (provider === 'kick' ? KICK_URL : '')
        )

        setWatchUrl(data.external_channel_url || '')
        setStreamTitle(data.stream_title || '')
        setStreamDescription(data.description || '')
      }
    }

    loadProviderSettings()

    return () => {
      active = false
    }
  }, [selectedChannelId, provider])

  // Copy values
  async function copyValue(value, label) {
    if (!value) return

    try {
      await navigator.clipboard.writeText(value)
      setCopied(label)

      window.setTimeout(() => {
        setCopied('')
      }, 1800)
    } catch {
      setError(
        'Clipboard access was blocked. Select and copy the text manually.'
      )
    }
  }

  // Save provider settings
  async function saveSettings(event) {
    event.preventDefault()

    setError('')
    setSuccess('')

    if (!supabase || !selectedChannelId) {
      setError('Select a channel before saving.')
      return
    }

    setBusy(true)

    const { error: saveError } = await supabase
      .from('channel_stream_settings')
      .upsert(
        {
          channel_id: selectedChannelId,
          provider,
          ingest_url: ingestUrl.trim() || null,
          external_channel_url: watchUrl.trim() || null,
          stream_title: streamTitle.trim() || null,
          description: streamDescription.trim() || null,
          updated_at: new Date().toISOString()
        },
        {
          onConflict: 'channel_id,provider'
        }
      )

    if (saveError) {
      setError(saveError.message)
    } else {
      setSuccess(
        'Streaming settings saved. Your private stream key was not stored.'
      )

      setStreamKey('')
      setShowKey(false)
    }

    setBusy(false)
  }

  // Create a channel
  async function createChannel(event) {
    event.preventDefault()

    setError('')
    setSuccess('')

    if (!supabase || !user?.id) {
      setError('Your account is not connected.')
      return
    }

    setBusy(true)

    const slug = name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')

    const { error: insertError } = await supabase
      .from('channels')
      .insert({
        owner_id: user.id,
        name: name.trim(),
        slug,
        description: description.trim() || null
      })

    if (insertError) {
      setError(insertError.message)
    } else {
      setName('')
      setDescription('')
      setSuccess('Your channel has been created.')
      await loadChannels()
    }

    setBusy(false)
  }

  // Delete a channel
  async function deleteChannel(id) {
    if (
      !window.confirm(
        'Delete this channel? This cannot be undone.'
      )
    ) return

    const { error: deleteError } = await supabase
      .from('channels')
      .delete()
      .eq('id', id)

    if (deleteError) {
      setError(deleteError.message)
    } else {
      await loadChannels()
    }
  }

  return (
    <>
      <div className="page-title-row">
        <div>
          <div className="eyebrow">CREATOR CENTER</div>
          <h1>Broadcaster workspace</h1>
          <p className="muted">
            Manage your channels and configure your streaming destinations.
          </p>
        </div>

        <div className="creator-badge">
          <Radio size={16} /> CREATOR TOOLS
        </div>
      </div>

      {error && (
        <div className="alert alert-error">{error}</div>
      )}

      {success && (
        <div className="alert alert-success">{success}</div>
      )}

      <div className="content-grid broadcaster-grid">
        {/* CREATE CHANNEL */}
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Create a channel</h2>
              <p>Set up the public identity for your broadcast.</p>
            </div>
            <Plus size={18} />
          </div>

          <form className="stack-form" onSubmit={createChannel}>
            <label>
              Channel name
              <input
                value={name}
                onChange={event => setName(event.target.value)}
                placeholder="e.g. Modz Gaming"
                required
                minLength={3}
                maxLength={40}
              />
            </label>

            <label>
              Description <span className="optional">OPTIONAL</span>
              <textarea
                value={description}
                onChange={event => setDescription(event.target.value)}
                placeholder="Tell viewers what your channel is about..."
                rows={4}
                maxLength={300}
              />
            </label>

            <button
              className="button button-primary"
              disabled={busy || name.trim().length < 3}
            >
              {busy ? 'Working...' : 'Create channel'}
              <Plus size={16} />
            </button>
          </form>
        </section>

        {/* CHANNEL LIST */}
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Your channels</h2>
              <p>
                {channels.length} channel
                {channels.length === 1 ? '' : 's'} created
              </p>
            </div>
            <Radio size={18} />
          </div>

          {loading ? (
            <div className="empty-state">Loading channels...</div>
          ) : channels.length ? (
            <div className="channel-list">
              {channels.map(channel => (
                <div className="channel-row" key={channel.id}>
                  <div className="channel-avatar">
                    <Radio />
                  </div>

                  <div className="channel-info">
                    <b>{channel.name}</b>
                    <small>/{channel.slug}</small>
                  </div>

                  <button
                    className="icon-button danger-icon"
                    title="Delete channel"
                    onClick={() => deleteChannel(channel.id)}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state compact">
              <div className="empty-icon">
                <Radio />
              </div>
              <b>Your channels will appear here</b>
              <p>Create a channel to get started.</p>
            </div>
          )}
        </section>
      </div>

      {/* STREAMING CONFIGURATION */}
      <section className="panel stream-setup">
        <div className="panel-heading">
          <div>
            <h2>Streaming connection</h2>
            <p>
              Choose a service to configure its streaming destination.
            </p>
          </div>
          <Radio size={18} />
        </div>

        {!channels.length ? (
          <div className="stream-placeholder">
            <Info size={22} />
            <div>
              <b>Create a channel first</b>
              <p>
                You need a channel before configuring streaming services.
              </p>
            </div>
          </div>
        ) : (
          <>
            <div className="stream-config-grid">
              <label>
                Select channel
                <select
                  value={selectedChannelId}
                  onChange={event =>
                    setSelectedChannelId(event.target.value)
                  }
                >
                  {channels.map(channel => (
                    <option key={channel.id} value={channel.id}>
                      {channel.name}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Streaming service
                <select
                  value={provider}
                  onChange={event => setProvider(event.target.value)}
                >
                  {PROVIDERS.map(item => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="provider-information">
              <div className="provider-icon">
                <Radio size={22} />
              </div>

              <div>
                <b>{selectedProvider?.name}</b>
                <p>{selectedProvider?.description}</p>
              </div>
            </div>

            <form className="stack-form" onSubmit={saveSettings}>
              {/* DESTINATION URL */}
              <label>
                Stream destination URL

                <div className="stream-input-row">
                  <input
                    type="url"
                    value={ingestUrl}
                    onChange={event => setIngestUrl(event.target.value)}
                    placeholder="Paste your provider's server URL"
                  />

                  <button
                    type="button"
                    className="button button-outline"
                    onClick={() =>
                      copyValue(ingestUrl, 'destination')
                    }
                    disabled={!ingestUrl}
                  >
                    {copied === 'destination'
                      ? <Check size={16} />
                      : <Copy size={16} />}
                    Copy
                  </button>
                </div>
              </label>

              {/* VIEWING URL */}
              <label>
                Public viewing URL

                <div className="stream-input-row">
                  <input
                    type="url"
                    value={watchUrl}
                    onChange={event => setWatchUrl(event.target.value)}
                    placeholder="https://..."
                  />

                  <button
                    type="button"
                    className="button button-outline"
                    onClick={() => copyValue(watchUrl, 'viewing')}
                    disabled={!watchUrl}
                  >
                    {copied === 'viewing'
                      ? <Check size={16} />
                      : <Copy size={16} />}
                    Copy
                  </button>
                </div>

                <span className="field-hint">
                  This is the link viewers use to watch your stream.
                </span>
              </label>

              {/* PRIVATE STREAM KEY */}
              <label>
                Private stream key

                <div className="stream-input-row">
                  <input
                    type={showKey ? 'text' : 'password'}
                    value={streamKey}
                    onChange={event => setStreamKey(event.target.value)}
                    placeholder="Enter your private stream key"
                    autoComplete="new-password"
                  />

                  <button
                    type="button"
                    className="button button-outline"
                    onClick={() => setShowKey(value => !value)}
                  >
                    {showKey
                      ? <EyeOff size={16} />
                      : <Eye size={16} />}
                    {showKey ? 'Hide' : 'Show'}
                  </button>

                  <button
                    type="button"
                    className="button button-outline"
                    onClick={() => copyValue(streamKey, 'key')}
                    disabled={!streamKey}
                  >
                    {copied === 'key'
                      ? <Check size={16} />
                      : <Copy size={16} />}
                    Copy
                  </button>
                </div>

                <span className="field-hint">
                  Your key is not saved to Supabase. It is cleared when
                  you switch providers or reload this page.
                </span>
              </label>

              {/* STREAM TITLE */}
              <label>
                Stream title
                <input
                  value={streamTitle}
                  onChange={event =>
                    setStreamTitle(event.target.value)
                  }
                  placeholder="Your stream title"
                  maxLength={100}
                />
              </label>

              {/* STREAM DESCRIPTION */}
              <label>
                Stream description
                <textarea
                  value={streamDescription}
                  onChange={event =>
                    setStreamDescription(event.target.value)
                  }
                  placeholder="Describe your stream..."
                  rows={3}
                  maxLength={500}
                />
              </label>

              <div className="stream-security-note">
                <ShieldCheck size={18} />
                <span>
                  Your private stream key is never included in the
                  database save request. Only non-secret settings are saved.
                </span>
              </div>

              <button
                className="button button-primary"
                disabled={busy}
              >
                <Save size={16} />
                {busy ? 'Saving...' : 'Save streaming settings'}
              </button>
            </form>

            {/* PROVIDER HELP */}
            <div className="stream-placeholder">
              <Info size={22} />

              <div>
                <b>Provider setup reminder</b>
                <p>
                  Get your server URL and stream key directly from
                  the selected provider. A saved destination does not
                  mean your stream is connected or live. Configure
                  OBS or another supported encoder separately.
                </p>

                {provider === 'youtube' && (
                  <a
                    href="https://studio.youtube.com/"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open YouTube Studio <ExternalLink size={14} />
                  </a>
                )}

                {provider === 'kick' && (
                  <a
                    href="https://kick.com/"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open Kick <ExternalLink size={14} />
                  </a>
                )}

                {provider === 'tiktok' && (
                  <a
                    href="https://livecenter.tiktok.com/activity/obs_onboarding"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open TikTok LIVE Center <ExternalLink size={14} />
                  </a>
                )}

                {provider === '100ms' && (
                  <a
                    href="https://dashboard.100ms.live/"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open 100ms Dashboard <ExternalLink size={14} />
                  </a>
                )}
              </div>
            </div>
          </>
        )}
      </section>
    </>
  )
}
