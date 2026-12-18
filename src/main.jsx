
import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Routes, Route } from 'react-router-dom'

import { AuthProvider } from './lib/AuthContext'
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'

import Home from './pages/Home'
import Auth from './pages/Auth'
import Dashboard from './pages/Dashboard'
import Broadcaster from './pages/Broadcaster'
import Settings from './pages/Settings'

import Services from './pages/Services'
import Orders from './pages/Orders'
import Admin from './pages/Admin'

import Channels from './pages/Channels'
import ChannelPage from './pages/ChannelPage'

import './styles.css'

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Layout>
          <Routes>
            {/* PUBLIC PAGES */}
            <Route path="/" element={<Home />} />
            <Route path="/services" element={<Services />} />

            {/* PUBLIC CREATOR PAGES */}
            <Route path="/channels" element={<Channels />} />
            <Route path="/channels/:slug" element={<ChannelPage />} />

            {/* AUTHENTICATION */}
            <Route path="/login" element={<Auth mode="login" />} />
            <Route path="/register" element={<Auth mode="register" />} />

            {/* CUSTOMER WORKSPACE */}
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <Dashboard />
                </ProtectedRoute>
              }
            />

            <Route
              path="/orders"
              element={
                <ProtectedRoute>
                  <Orders />
                </ProtectedRoute>
              }
            />

            <Route
              path="/broadcaster"
              element={
                <ProtectedRoute>
                  <Broadcaster />
                </ProtectedRoute>
              }
            />

            <Route
              path="/settings"
              element={
                <ProtectedRoute>
                  <Settings />
                </ProtectedRoute>
              }
            />

            {/* ADMIN WORKSPACE */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute>
                  <Admin />
                </ProtectedRoute>
              }
            />

            {/* NOT FOUND */}
            <Route
              path="*"
              element={
                <div className="empty-state">
                  <h2>Page not found</h2>
                  <p>The page you're looking for doesn't exist.</p>
                  <a className="button button-primary" href="/">
                    Return home
                  </a>
                </div>
              }
            />
          </Routes>
        </Layout>
      </BrowserRouter>
    </AuthProvider>
  )
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
