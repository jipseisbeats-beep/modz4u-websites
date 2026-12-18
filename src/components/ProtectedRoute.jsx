import { Navigate } from 'react-router-dom'
import { useAuth } from '../lib/AuthContext'
export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="loading-screen"><div className="spinner"/><span>Loading your workspace…</span></div>
  return user ? children : <Navigate to="/login" replace />
}
