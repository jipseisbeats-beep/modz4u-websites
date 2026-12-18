
import { useEffect, useState } from 'react'
import {
  ShieldCheck,
  ClipboardList,
  Package,
  CheckCircle2,
  RefreshCw,
  AlertCircle,
  Save,
  Users,
  Crown,
  Search,
  Radio,
  Eye,
  EyeOff,
  History,
  Ban,
  UserCheck
} from 'lucide-react'
import { useAuth } from '../lib/AuthContext'
import { supabase } from '../lib/supabase'

const statusOptions = [
  'submitted', 'reviewing', 'awaiting_customer', 'approved',
  'in_progress', 'completed', 'cancelled', 'rejected'
]

const availabilityOptions = [
  'available', 'inquiry_only', 'pending_confirmation', 'unavailable'
]

const roleOptions = ['customer', 'admin', 'owner']

const money = cents =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD'
  }).format((cents || 0) / 100)

const formatDate = value =>
  value ? new Date(value).toLocaleString() : 'Unknown'

export default function Admin() {
  const { user, profile, loading: authLoading } = useAuth()

  const [orders, setOrders] = useState([])
  const [services, setServices] = useState([])
  const [users, setUsers] = useState([])
  const [channels, setChannels] = useState([])
  const [activity, setActivity] = useState([])

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [notes, setNotes] = useState({})
  const [userSearch, setUserSearch] = useState('')
  const [serviceEdits, setServiceEdits] = useState({})

  const authorized = ['admin', 'owner'].includes(profile?.role)
  const isOwner = profile?.role === 'owner'

  async function refreshUsersAndActivity() {
    const [userResult, activityResult] = await Promise.all([
      supabase.rpc('admin_list_users_with_status'),
      supabase
        .from('admin_activity_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100)
    ])

    if (userResult.error) throw userResult.error
    if (activityResult.error) throw activityResult.error

    setUsers(userResult.data || [])
    setActivity(activityResult.data || [])
  }

  async function loadDashboard() {
    if (!authorized) {
      setLoading(false)
      return
    }

    setLoading(true)
    setError('')

    const results = await Promise.all([
      supabase
        .from('store_orders')
        .select('*')
        .order('created_at', { ascending: false }),

      supabase
        .from('store_services')
        .select('*')
        .order('sort_order'),

      supabase.rpc('admin_list_users_with_status'),

      supabase
        .from('channels')
        .select('id, owner_id, name, slug, description, is_live, is_public, created_at')
        .order('created_at', { ascending: false }),

      supabase
        .from('admin_activity_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100)
    ])

    const [
      orderResult,
      serviceResult,
      userResult,
      channelResult,
      activityResult
    ] = results

    const errors = [
      orderResult.error,
      serviceResult.error,
      userResult.error,
      channelResult.error,
      activityResult.error
    ].filter(Boolean)

    if (errors.length) {
      setError(errors.map(item => item.message).join(' | '))
    }

    if (!orderResult.error) {
      setOrders(orderResult.data || [])
      setNotes(
        Object.fromEntries(
          (orderResult.data || []).map(order => [
            order.id,
            order.admin_notes || ''
          ])
        )
      )
    }

    if (!serviceResult.error) setServices(serviceResult.data || [])
    if (!userResult.error) setUsers(userResult.data || [])
    if (!channelResult.error) setChannels(channelResult.data || [])
    if (!activityResult.error) setActivity(activityResult.data || [])

    setLoading(false)
  }

  useEffect(() => {
    if (!authLoading && user && authorized) {
      loadDashboard()
    } else if (!authLoading) {
      setLoading(false)
    }
  }, [authLoading, user?.id, profile?.role])

  async function updateOrder(order, changes) {
    setSaving(order.id)
    setError('')
    setMessage('')

    const { data, error: updateError } = await supabase
      .from('store_orders')
      .update({
        ...changes,
        updated_at: new Date().toISOString()
      })
      .eq('id', order.id)
      .select()
      .single()

    if (updateError) {
      setError(updateError.message)
    } else {
      setOrders(current =>
        current.map(item => item.id === order.id ? data : item)
      )

      setMessage(`Order #${order.order_number || order.id.slice(0, 8)} updated.`)
      try {
        await refreshUsersAndActivity()
      } catch (logError) {
        console.error('Dashboard refresh failed:', logError)
      }
    }

    setSaving('')
  }

  async function updateService(service, changes) {
    setSaving(service.id)
    setError('')
    setMessage('')

    const { data, error: updateError } = await supabase
      .from('store_services')
      .update({
        ...changes,
        updated_at: new Date().toISOString()
      })
      .eq('id', service.id)
      .select()
      .single()

    if (updateError) {
      setError(updateError.message)
    } else {
      setServices(current =>
        current.map(item => item.id === service.id ? data : item)
      )

      setMessage(`${service.name} updated.`)

      try {
        const { data: logs } = await supabase
          .from('admin_activity_logs')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(100)

        if (logs) setActivity(logs)
      } catch (logError) {
        console.error(logError)
      }
    }

    setSaving('')
  }

  async function changeUserRole(target, newRole) {
    if (!isOwner) {
      setError('Only owners can change account roles.')
      return
    }

    if (target.id === user.id) {
      setError('You cannot change your own role.')
      return
    }

    if (!roleOptions.includes(newRole)) return

    if (target.is_suspended) {
      setError('Restore this account before changing its role.')
      return
    }

    const confirmed = window.confirm(
      `Change ${target.email}'s role from ${target.role} to ${newRole}?`
    )

    if (!confirmed) return

    setSaving(target.id)
    setError('')
    setMessage('')

    const { error: roleError } = await supabase.rpc(
      'manage_profile_role',
      {
        target_user_id: target.id,
        new_role: newRole
      }
    )

    if (roleError) {
      setError(roleError.message)
    } else {
      setMessage(`Updated ${target.email} to ${newRole}.`)

      try {
        await refreshUsersAndActivity()
      } catch (refreshError) {
        setError(refreshError.message)
      }
    }

    setSaving('')
  }

  async function changeSuspension(target, suspended) {
    if (target.id === user.id) {
      setError('You cannot suspend or restore your own account.')
      return
    }

    if (target.role === 'owner') {
      setError('Owner accounts are protected.')
      return
    }

    if (!isOwner && target.role !== 'customer') {
      setError('Only owners can manage administrator accounts.')
      return
    }

    let reason = ''

    if (suspended) {
      reason = window.prompt(
        `Enter the reason for suspending ${target.email} (required, maximum 500 characters):`
      )

      if (reason === null) return

      reason = reason.trim()

      if (!reason || reason.length > 500) {
        setError('A suspension reason of 1–500 characters is required.')
        return
      }

      const confirmed = window.confirm(
        `Suspend ${target.email}? They will lose access to their account.`
      )

      if (!confirmed) return
    } else {
      const confirmed = window.confirm(
        `Restore ${target.email}'s account access?`
      )

      if (!confirmed) return
    }

    setSaving(target.id)
    setError('')
    setMessage('')

    const { data, error: functionError } = await supabase.functions.invoke(
      'manage-account-suspension',
      {
        body: {
          targetUserId: target.id,
          suspended,
          reason
        }
      }
    )

    if (functionError) {
      setError(functionError.message || 'The account operation failed.')
      setSaving('')
      return
    }

    if (data?.error) {
      setError(data.error)
      setSaving('')
      return
    }

    setMessage(data?.message || (
      suspended ? 'Account suspended.' : 'Account restored.'
    ))

    try {
      await refreshUsersAndActivity()
    } catch (refreshError) {
      setError(
        `Account operation completed, but dashboard refresh failed: ${refreshError.message}`
      )
    }

    setSaving('')
  }

  async function updateChannel(channel, changes) {
    setSaving(channel.id)
    setError('')
    setMessage('')

    const { data, error: updateError } = await supabase
      .from('channels')
      .update({
        ...changes,
        updated_at: new Date().toISOString()
      })
      .eq('id', channel.id)
      .select()
      .single()

    if (updateError) {
      setError(updateError.message)
    } else {
      setChannels(current =>
        current.map(item => item.id === channel.id ? data : item)
      )

      setMessage(`${channel.name} updated.`)

      const { data: logs } = await supabase
        .from('admin_activity_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100)

      if (logs) setActivity(logs)
    }

    setSaving('')
  }

  function updateServiceDraft(service, field, value) {
    setServiceEdits(current => ({
      ...current,
      [service.id]: {
        ...current[service.id],
        [field]: value
      }
    }))
  }

  async function saveServiceDetails(service) {
    const draft = serviceEdits[service.id] || {}

    const name = draft.name ?? service.name
    const description = draft.description ?? service.description
    const price = draft.price ?? (service.price_cents / 100).toFixed(2)
    const parsedPrice = Number(price)

    if (!name.trim()) {
      setError('Service name cannot be empty.')
      return
    }

    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setError('Enter a valid service price.')
      return
    }

    await updateService(service, {
      name: name.trim(),
      description,
      price_cents: Math.round(parsedPrice * 100)
    })

    setServiceEdits(current => {
      const next = { ...current }
      delete next[service.id]
      return next
    })
  }

  if (authLoading || (loading && !authorized)) {
    return <div className="store-empty">Checking administrator permissions...</div>
  }

  if (!user) {
    return (
      <div className="store-empty">
        <ShieldCheck size={32} />
        <h2>Sign in required</h2>
        <p>Sign in with an administrator account to continue.</p>
      </div>
    )
  }

  if (!authorized) {
    return (
      <div className="store-empty">
        <ShieldCheck size={32} />
        <h2>Access denied</h2>
        <p>This page is restricted to authorized owners and administrators.</p>
      </div>
    )
  }

  const pendingCount = orders.filter(order =>
    ['submitted', 'reviewing', 'awaiting_customer'].includes(order.status)
  ).length

  const completedCount = orders.filter(
    order => order.status === 'completed'
  ).length

  const revenueTotal = orders
    .filter(order =>
      ['approved', 'in_progress', 'completed'].includes(order.status)
    )
    .reduce((sum, order) => sum + (order.price_cents || 0), 0)

  const filteredUsers = users.filter(item => {
    const search = userSearch.toLowerCase()

    return (
      (item.email || '').toLowerCase().includes(search) ||
      (item.display_name || '').toLowerCase().includes(search) ||
      (item.role || '').toLowerCase().includes(search)
    )
  })

  return (
    <div className="admin-page">
      <div className="page-heading-row">
        <div>
          <div className="eyebrow">
            <ShieldCheck size={15} /> MODZ 4 U MANAGEMENT
          </div>
          <h1>Admin dashboard</h1>
          <p>Manage users, orders, services, and creator channels.</p>
          <span className="admin-role">{profile.role.toUpperCase()} ACCESS</span>
        </div>

        <button
          className="button button-outline"
          onClick={loadDashboard}
          disabled={saving !== '' || loading}
        >
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      {error && (
        <div className="store-message error">
          <AlertCircle size={18} /> {error}
        </div>
      )}

      {message && (
        <div className="store-message success">
          <CheckCircle2 size={18} /> {message}
        </div>
      )}

      <div className="admin-stats">
        <article className="admin-stat">
          <ClipboardList />
          <span>Total orders</span>
          <strong>{orders.length}</strong>
        </article>
        <article className="admin-stat">
          <AlertCircle />
          <span>Needs attention</span>
          <strong>{pendingCount}</strong>
        </article>
        <article className="admin-stat">
          <CheckCircle2 />
          <span>Completed</span>
          <strong>{completedCount}</strong>
        </article>
        <article className="admin-stat">
          <Package />
          <span>Approved / active value</span>
          <strong>{money(revenueTotal)}</strong>
        </article>
      </div>

      {/* USER MANAGEMENT */}
      <section className="admin-section">
        <div className="section-heading">
          <div>
            <div className="eyebrow">ACCOUNT MANAGEMENT</div>
            <h2><Users size={21} /> User management</h2>
          </div>
          <span className="store-count">{users.length} users</span>
        </div>

        <label className="admin-search">
          <Search size={17} />
          <input
            type="search"
            value={userSearch}
            onChange={event => setUserSearch(event.target.value)}
            placeholder="Search by email, display name, or role..."
          />
        </label>

        {loading ? (
          <div className="store-empty">Loading users...</div>
        ) : filteredUsers.length === 0 ? (
          <div className="store-empty">No matching users found.</div>
        ) : (
          <div className="admin-users">
            {filteredUsers.map(account => {
              const canManageSuspension =
                account.id !== user.id &&
                account.role !== 'owner' &&
                (isOwner || account.role === 'customer')

              return (
                <article className="admin-user-row" key={account.id}>
                  <div className="admin-user-info">
                    <strong>{account.display_name || 'Creator'}</strong>
                    <span>{account.email}</span>
                    <small>Joined: {formatDate(account.created_at)}</small>
                    <small className="admin-user-id">ID: {account.id}</small>

                    {account.is_suspended ? (
                      <>
                        <span className="admin-role" style={{ color: '#ff7777' }}>
                          SUSPENDED
                        </span>
                        <small>Suspended: {formatDate(account.suspended_at)}</small>
                        <small>Reason: {account.suspension_reason || 'Not provided'}</small>
                      </>
                    ) : (
                      <small style={{ color: '#65c98a' }}>Account active</small>
                    )}
                  </div>

                  <div className="admin-user-role">
                    {account.role === 'owner' ? (
                      <span className="admin-role owner">
                        <Crown size={14} /> OWNER
                      </span>
                    ) : (
                      <span className="admin-role">
                        {account.role.toUpperCase()}
                      </span>
                    )}

                    {isOwner && account.id !== user.id && !account.is_suspended && (
                      <label>
                        Change role
                        <select
                          value={account.role}
                          disabled={saving === account.id}
                          onChange={event =>
                            changeUserRole(account, event.target.value)
                          }
                        >
                          {roleOptions.map(role => (
                            <option key={role} value={role}>
                              {role.toUpperCase()}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}

                    {canManageSuspension && (
                      <button
                        className={`button ${account.is_suspended ? 'button-outline' : 'button-primary'}`}
                        disabled={saving === account.id}
                        onClick={() =>
                          changeSuspension(account, !account.is_suspended)
                        }
                      >
                        {account.is_suspended ? (
                          <>
                            <UserCheck size={15} />
                            {saving === account.id ? 'Restoring...' : 'Restore account'}
                          </>
                        ) : (
                          <>
                            <Ban size={15} />
                            {saving === account.id ? 'Suspending...' : 'Suspend account'}
                          </>
                        )}
                      </button>
                    )}

                    {account.id === user.id && <small>Your account</small>}
                    {account.role === 'owner' && account.id !== user.id && (
                      <small>Protected owner account</small>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        )}

        {!isOwner && (
          <p className="admin-help-text">
            Only owners can promote or demote account roles. Administrators can
            suspend and restore customer accounts.
          </p>
        )}
      </section>

      {/* ORDER MANAGEMENT */}
      <section className="admin-section">
        <div className="section-heading">
          <div>
            <div className="eyebrow">CUSTOMER REQUESTS</div>
            <h2>Order management</h2>
          </div>
          <span className="store-count">{orders.length} orders</span>
        </div>

        {loading ? (
          <div className="store-empty">Loading orders...</div>
        ) : orders.length === 0 ? (
          <div className="store-empty">No customer orders have been submitted yet.</div>
        ) : (
          <div className="admin-orders">
            {orders.map(order => (
              <article className="admin-order-card" key={order.id}>
                <div className="admin-order-header">
                  <div>
                    <span className="order-number">
                      ORDER #{order.order_number || order.id.slice(0, 8)}
                    </span>
                    <h3>{order.service_name}</h3>
                    <p>{order.platform} · {order.gamertag}</p>
                    <small>Customer ID: {order.user_id}</small>
                    <small>{formatDate(order.created_at)}</small>
                  </div>
                  <strong>{money(order.price_cents)}</strong>
                </div>

                {order.customer_notes && (
                  <div className="admin-customer-note">
                    <b>Customer details</b>
                    <p>{order.customer_notes}</p>
                  </div>
                )}

                <div className="admin-order-controls">
                  <label>
                    Order status
                    <select
                      value={order.status}
                      onChange={event =>
                        updateOrder(order, { status: event.target.value })
                      }
                      disabled={saving === order.id}
                    >
                      {statusOptions.map(status => (
                        <option key={status} value={status}>
                          {status.replaceAll('_', ' ')}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="admin-notes-field">
                    Private admin notes
                    <textarea
                      rows={2}
                      maxLength={2000}
                      value={notes[order.id] || ''}
                      onChange={event =>
                        setNotes(current => ({
                          ...current,
                          [order.id]: event.target.value
                        }))
                      }
                      placeholder="Internal notes for administrators..."
                    />
                  </label>

                  <button
                    className="button button-primary"
                    disabled={saving === order.id}
                    onClick={() =>
                      updateOrder(order, {
                        admin_notes: notes[order.id] || ''
                      })
                    }
                  >
                    <Save size={15} />
                    {saving === order.id ? 'Saving...' : 'Save notes'}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* SERVICE MANAGEMENT */}
      <section className="admin-section">
        <div className="section-heading">
          <div>
            <div className="eyebrow">STORE MANAGEMENT</div>
            <h2>Service catalog</h2>
          </div>
          <span className="store-count">{services.length} services</span>
        </div>

        {services.length === 0 && !loading ? (
          <div className="store-empty">No services found.</div>
        ) : (
          <div className="admin-services">
            {services.map(service => {
              const draft = serviceEdits[service.id] || {}

              return (
                <article className="admin-service-row" key={service.id}>
                  <div className="admin-service-info">
                    <strong>{service.name}</strong>
                    <span>{service.game.toUpperCase()} · {service.category}</span>
                    <span>{money(service.price_cents)}</span>
                  </div>

                  <div className="admin-service-edit">
                    <label>
                      Service name
                      <input
                        value={draft.name ?? service.name}
                        onChange={event =>
                          updateServiceDraft(service, 'name', event.target.value)
                        }
                      />
                    </label>

                    <label>
                      Description
                      <textarea
                        rows={2}
                        value={draft.description ?? service.description}
                        onChange={event =>
                          updateServiceDraft(service, 'description', event.target.value)
                        }
                      />
                    </label>

                    <label>
                      Price (USD)
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={draft.price ?? (service.price_cents / 100).toFixed(2)}
                        onChange={event =>
                          updateServiceDraft(service, 'price', event.target.value)
                        }
                      />
                    </label>

                    <button
                      className="button button-primary"
                      disabled={saving === service.id}
                      onClick={() => saveServiceDetails(service)}
                    >
                      <Save size={15} /> Save service details
                    </button>
                  </div>

                  <label>
                    Availability
                    <select
                      value={service.availability_status}
                      disabled={saving === service.id}
                      onChange={event =>
                        updateService(service, {
                          availability_status: event.target.value
                        })
                      }
                    >
                      {availabilityOptions.map(status => (
                        <option key={status} value={status}>
                          {status.replaceAll('_', ' ')}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="admin-active-toggle">
                    <input
                      type="checkbox"
                      checked={service.is_active}
                      disabled={saving === service.id}
                      onChange={event =>
                        updateService(service, { is_active: event.target.checked })
                      }
                    />
                    Active listing
                  </label>
                </article>
              )
            })}
          </div>
        )}
      </section>

      {/* CREATOR MANAGEMENT */}
      <section className="admin-section">
        <div className="section-heading">
          <div>
            <div className="eyebrow">CREATOR MANAGEMENT</div>
            <h2><Radio size={21} /> Creator channels</h2>
          </div>
          <span className="store-count">{channels.length} channels</span>
        </div>

        {loading ? (
          <div className="store-empty">Loading channels...</div>
        ) : channels.length === 0 ? (
          <div className="store-empty">No creator channels found.</div>
        ) : (
          <div className="admin-channels">
            {channels.map(channel => (
              <article className="admin-channel-row" key={channel.id}>
                <div className="admin-channel-info">
                  <strong>{channel.name}</strong>
                  <span>/{channel.slug}</span>
                  <small>Owner ID: {channel.owner_id}</small>
                  <small>{formatDate(channel.created_at)}</small>
                  {channel.description && <p>{channel.description}</p>}
                </div>

                <div className="admin-channel-controls">
                  <label className="admin-active-toggle">
                    <input
                      type="checkbox"
                      checked={channel.is_public}
                      disabled={saving === channel.id}
                      onChange={event =>
                        updateChannel(channel, { is_public: event.target.checked })
                      }
                    />
                    {channel.is_public ? (
                      <><Eye size={15} /> Public</>
                    ) : (
                      <><EyeOff size={15} /> Hidden</>
                    )}
                  </label>

                  <label className="admin-active-toggle">
                    <input
                      type="checkbox"
                      checked={channel.is_live}
                      disabled={saving === channel.id}
                      onChange={event =>
                        updateChannel(channel, { is_live: event.target.checked })
                      }
                    />
                    {channel.is_live ? 'Marked live' : 'Not live'}
                  </label>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* ACTIVITY LOG */}
      <section className="admin-section">
        <div className="section-heading">
          <div>
            <div className="eyebrow">ADMIN AUDIT HISTORY</div>
            <h2><History size={21} /> Activity log</h2>
          </div>
          <span className="store-count">{activity.length} recent actions</span>
        </div>

        {loading ? (
          <div className="store-empty">Loading activity...</div>
        ) : activity.length === 0 ? (
          <div className="store-empty">
            No administrator activity has been recorded yet.
          </div>
        ) : (
          <div className="admin-activity-list">
            {activity.map(item => (
              <article className="admin-activity-row" key={item.id}>
                <div>
                  <strong>{item.action}</strong>
                  <span>{item.target_type || 'record'} · {item.target_id || '—'}</span>
                  <small>Actor: {item.actor_id}</small>
                  <small>{formatDate(item.created_at)}</small>
                  {item.details && (
                    <pre>{JSON.stringify(item.details, null, 2)}</pre>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
