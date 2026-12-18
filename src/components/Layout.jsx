
import { useState } from 'react'
import { NavLink, Link, useNavigate } from 'react-router-dom'

import {
  Home,
  LayoutDashboard,
  Radio,
  Settings,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  Users,
  ShoppingBag,
  Store
} from 'lucide-react'

import { useAuth } from '../lib/AuthContext'
import Brand from './Brand'

export default function Layout({ children }) {
  const { user, profile, signOut } = useAuth()
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()

  const isAdmin = ['admin', 'owner'].includes(profile?.role)

  const links = [
    {
      to: '/',
      label: 'Home',
      icon: Home,
      end: true
    },
    {
      to: '/channels',
      label: 'Creators',
      icon: Users
    },
    {
      to: '/services',
      label: 'Services',
      icon: Store
    },

    ...(user
      ? [
          {
            to: '/dashboard',
            label: 'Dashboard',
            icon: LayoutDashboard
          },
          {
            to: '/orders',
            label: 'My Orders',
            icon: ShoppingBag
          },
          {
            to: '/broadcaster',
            label: 'Broadcaster',
            icon: Radio
          },
          {
            to: '/settings',
            label: 'Settings',
            icon: Settings
          }
        ]
      : []),

    ...(user && isAdmin
      ? [
          {
            to: '/admin',
            label: 'Admin Dashboard',
            icon: ShieldCheck
          }
        ]
      : [])
  ]

  async function logout() {
    await signOut()
    setOpen(false)
    navigate('/')
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${open ? 'sidebar-open' : ''}`}>
        <div className="sidebar-top">
          <Link to="/" onClick={() => setOpen(false)}>
            <Brand />
          </Link>

          <button
            className="icon-button mobile-close"
            onClick={() => setOpen(false)}
            aria-label="Close menu"
          >
            <X />
          </button>
        </div>

        <div className="side-label">WORKSPACE</div>

        <nav>
          {links.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              end={end}
              to={to}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `nav-link ${isActive ? 'active' : ''}`
              }
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="secure-note">
            <ShieldCheck size={17} />

            <span>
              <b>Secure workspace</b>
              <small>Account protected by Supabase</small>
            </span>
          </div>

          {user ? (
            <button
              className="nav-link logout-button"
              onClick={logout}
            >
              <LogOut size={18} />
              <span>Sign out</span>
            </button>
          ) : (
            <Link
              className="nav-link"
              to="/login"
              onClick={() => setOpen(false)}
            >
              <LogOut size={18} />
              <span>Sign in</span>
            </Link>
          )}
        </div>
      </aside>

      {open && (
        <button
          className="mobile-scrim"
          onClick={() => setOpen(false)}
          aria-label="Close menu"
        />
      )}

      <main className="main-area">
        <header className="topbar">
          <button
            className="icon-button mobile-menu"
            onClick={() => setOpen(true)}
            aria-label="Open menu"
          >
            <Menu />
          </button>

          <div className="breadcrumb">
            MODZ 4 U <span>/</span> STREAMING SERVICES
          </div>

          <div className="topbar-right">
            {user ? (
              <>
                <span className="online-dot" />

                <span className="top-user">
                  {profile?.display_name || user.email}
                </span>

                <div className="avatar">
                  {(profile?.display_name || user.email || 'M')
                    .slice(0, 1)
                    .toUpperCase()}
                </div>
              </>
            ) : (
              <Link
                className="button button-small button-outline"
                to="/login"
              >
                Sign in
              </Link>
            )}
          </div>
        </header>

        <div className="page-content">
          {children}
        </div>

        <footer className="footer">
          <span>
            © {new Date().getFullYear()} Modz 4 U Streaming Services
          </span>

          <span>Built for creators.</span>
        </footer>
      </main>
    </div>
  )
}
