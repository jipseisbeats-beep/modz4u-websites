
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ShoppingBag, Gamepad2, CheckCircle2, Clock3,
  AlertCircle, Send, LoaderCircle
} from 'lucide-react'
import { useAuth } from '../lib/AuthContext'
import { supabase, isSupabaseConfigured } from '../lib/supabase'

const games = [
  { id: 'all', label: 'All services' },
  { id: 'bo2', label: 'Black Ops 2' },
  { id: 'bo3', label: 'Black Ops 3' },
  { id: 'gta6', label: 'GTA 6' }
]

const money = cents =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD'
  }).format((cents || 0) / 100)

export default function Services() {
  const { user } = useAuth()
  const [services, setServices] = useState([])
  const [game, setGame] = useState('all')
  const [selected, setSelected] = useState(null)
  const [platform, setPlatform] = useState('PlayStation 5')
  const [gamertag, setGamertag] = useState('')
  const [notes, setNotes] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    async function loadServices() {
      if (!isSupabaseConfigured) {
        setError('Supabase is not configured. Check your environment variables.')
        setLoading(false)
        return
      }

      const { data, error: loadError } = await supabase
        .from('store_services')
        .select('*')
        .eq('is_active', true)
        .order('sort_order', { ascending: true })

      if (!active) return

      if (loadError) setError(loadError.message)
      else setServices(data || [])

      setLoading(false)
    }

    loadServices()
    return () => { active = false }
  }, [])

  const visibleServices = services.filter(
    item => game === 'all' || item.game === game
  )

  function requestService(service) {
    setError('')
    setMessage('')
    if (!user) {
      window.location.href = '/login'
      return
    }
    setSelected(service)
  }

  async function submitOrder(event) {
    event.preventDefault()
    setError('')
    setMessage('')

    if (!user) {
      setError('Please sign in before submitting an order.')
      return
    }

    if (!selected) return

    if (gamertag.trim().length < 2 || gamertag.trim().length > 64) {
      setError('Enter a gamertag between 2 and 64 characters.')
      return
    }

    setSubmitting(true)

    const { error: orderError } = await supabase
      .from('store_orders')
      .insert({
        user_id: user.id,
        service_id: selected.id,
        platform,
        gamertag: gamertag.trim(),
        customer_notes: notes.trim()
      })

    setSubmitting(false)

    if (orderError) {
      setError(orderError.message)
      return
    }

    setSelected(null)
    setGamertag('')
    setNotes('')
    setMessage('Your order request was submitted. View its progress in My Orders.')
  }

  function availabilityLabel(status) {
    if (status === 'pending_confirmation') return 'Coming soon'
    if (status === 'unavailable') return 'Unavailable'
    if (status === 'inquiry_only') return 'Request inquiry'
    return 'Available'
  }

  return (
    <div className="store-page">
      <section className="store-hero">
        <div className="eyebrow"><ShoppingBag size={15}/> MODZ 4 U STORE</div>
        <h1>Find your next <span>service.</span></h1>
        <p>Browse our gaming service catalog and submit an order request securely.</p>
        <div className="store-hero-actions">
          <a href="#catalog" className="button button-primary">Browse services</a>
          {user
            ? <Link to="/orders" className="button button-outline">My orders</Link>
            : <Link to="/login" className="button button-outline">Sign in</Link>}
        </div>
      </section>

      {message && <div className="store-message success"><CheckCircle2 size={18}/>{message}</div>}
      {error && <div className="store-message error"><AlertCircle size={18}/>{error}</div>}

      <section id="catalog" className="store-catalog">
        <div className="section-heading">
          <div>
            <div className="eyebrow">SERVICE CATALOG</div>
            <h2>Browse services</h2>
          </div>
          <span className="store-count">{visibleServices.length} listings</span>
        </div>

        <div className="store-filters">
          {games.map(item => (
            <button
              key={item.id}
              className={`store-filter ${game === item.id ? 'active' : ''}`}
              onClick={() => setGame(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="store-empty"><LoaderCircle className="spin"/> Loading catalog...</div>
        ) : visibleServices.length === 0 ? (
          <div className="store-empty">No services are currently listed in this category.</div>
        ) : (
          <div className="store-grid">
            {visibleServices.map(service => {
              const pending = service.availability_status === 'pending_confirmation'
              const unavailable = service.availability_status === 'unavailable'
              const features = Array.isArray(service.features) ? service.features : []

              return (
                <article className="store-card" key={service.id}>
                  <div className="store-card-top">
                    <span className="store-game">
                      <Gamepad2 size={15}/>
                      {service.game === 'bo2' ? 'BLACK OPS 2' : service.game === 'bo3' ? 'BLACK OPS 3' : 'GTA 6'}
                    </span>
                    <span className={`availability ${pending ? 'pending' : unavailable ? 'unavailable' : ''}`}>
                      {pending && <Clock3 size={13}/>}
                      {availabilityLabel(service.availability_status)}
                    </span>
                  </div>

                  <div className="store-category">{service.category}</div>
                  <h3>{service.name}</h3>
                  <p className="store-description">{service.description}</p>

                  <ul className="store-features">
                    {features.map((feature, index) => (
                      <li key={`${service.id}-${index}`}>
                        <CheckCircle2 size={15}/><span>{feature}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="store-card-bottom">
                    <div>
                      <span className="store-price-label">PRICE</span>
                      <strong>{money(service.price_cents)}</strong>
                    </div>
                    <button
                      className="button button-primary"
                      disabled={pending || unavailable}
                      onClick={() => requestService(service)}
                    >
                      {pending ? 'Coming soon' : unavailable ? 'Unavailable' : 'Request service'}
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      <div className="store-disclaimer">
        <AlertCircle size={17}/>
        <p>Orders are requests, not guaranteed fulfillment. Compatibility, authorization, and availability must be confirmed before work begins. Never send passwords, QR login codes, or session tokens.</p>
      </div>

      {selected && (
        <div className="modal-backdrop" onClick={() => !submitting && setSelected(null)}>
          <section
            className="order-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="order-title"
            onClick={event => event.stopPropagation()}
          >
            <div className="section-heading">
              <div>
                <div className="eyebrow">NEW ORDER REQUEST</div>
                <h2 id="order-title">{selected.name}</h2>
              </div>
              <button className="icon-button" onClick={() => setSelected(null)} disabled={submitting}>×</button>
            </div>

            <div className="order-summary">
              <span>{selected.game.toUpperCase()} · {selected.category}</span>
              <strong>{money(selected.price_cents)}</strong>
            </div>

            <form onSubmit={submitOrder} className="store-order-form">
              <label>
                Platform
                <select value={platform} onChange={event => setPlatform(event.target.value)} required>
                  <option>PlayStation 5</option>
                  <option>PlayStation 4</option>
                  <option>Xbox Series X/S</option>
                  <option>Xbox One</option>
                  <option>PC</option>
                  <option>Other</option>
                </select>
              </label>

              <label>
                Gamertag
                <input
                  value={gamertag}
                  onChange={event => setGamertag(event.target.value)}
                  placeholder="Your in-game username"
                  minLength={2}
                  maxLength={64}
                  required
                />
              </label>

              <label>
                Additional details (optional)
                <textarea
                  value={notes}
                  onChange={event => setNotes(event.target.value)}
                  placeholder="Tell us anything relevant to your request. Do not include passwords or login codes."
                  maxLength={1000}
                  rows={4}
                />
              </label>

              <button className="button button-primary button-block" disabled={submitting}>
                {submitting ? <><LoaderCircle className="spin" size={17}/> Submitting...</> : <><Send size={17}/> Submit order request</>}
              </button>
              <p className="order-footnote">No payment is taken on this form. The team must confirm the request before proceeding.</p>
            </form>
          </section>
        </div>
      )}
    </div>
  )
}
