
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ClipboardList, Clock3, CheckCircle2, AlertCircle, RefreshCw } from 'lucide-react'
import { useAuth } from '../lib/AuthContext'
import { supabase } from '../lib/supabase'

const statuses = {
  submitted: 'Submitted',
  reviewing: 'Under review',
  awaiting_customer: 'Awaiting you',
  approved: 'Approved',
  in_progress: 'In progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
  rejected: 'Rejected'
}

const money = cents =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
    .format((cents || 0) / 100)

export default function Orders() {
  const { user } = useAuth()
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function loadOrders() {
    if (!user) return
    setLoading(true)
    setError('')

    const { data, error: resultError } = await supabase
      .from('store_orders')
      .select('*')
      .order('created_at', { ascending: false })

    if (resultError) setError(resultError.message)
    else setOrders(data || [])

    setLoading(false)
  }

  useEffect(() => { loadOrders() }, [user?.id])

  return (
    <section className="orders-page">
      <div className="page-heading-row">
        <div>
          <div className="eyebrow"><ClipboardList size={15}/> CUSTOMER WORKSPACE</div>
          <h1>My orders</h1>
          <p>Track your service requests and their latest status.</p>
        </div>
        <button className="button button-outline" onClick={loadOrders} disabled={loading}>
          <RefreshCw size={16}/> Refresh
        </button>
      </div>

      {error && <div className="store-message error"><AlertCircle size={18}/>{error}</div>}

      {loading ? (
        <div className="store-empty">Loading your orders...</div>
      ) : orders.length === 0 ? (
        <div className="store-empty orders-empty">
          <ClipboardList size={34}/>
          <h2>No orders yet</h2>
          <p>Your submitted service requests will appear here.</p>
          <Link to="/services" className="button button-primary">Browse services</Link>
        </div>
      ) : (
        <div className="orders-list">
          {orders.map(order => (
            <article className="order-row" key={order.id}>
              <div className="order-row-main">
                <div className="order-row-icon"><ClipboardList size={20}/></div>
                <div>
                  <span className="order-number">ORDER #{order.order_number || order.id.slice(0, 8)}</span>
                  <h3>{order.service_name}</h3>
                  <p>{order.platform} · {order.gamertag}</p>
                  <time>{new Date(order.created_at).toLocaleString()}</time>
                </div>
              </div>
              <div className="order-row-end">
                <strong>{money(order.price_cents)}</strong>
                <span className={`order-status status-${order.status}`}>
                  {statuses[order.status] || order.status}
                </span>
              </div>
              {order.admin_notes && (
                <div className="order-admin-note">
                  <strong>Team update</strong>
                  <p>{order.admin_notes}</p>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
