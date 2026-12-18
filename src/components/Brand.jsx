import { RadioTower } from 'lucide-react'
export default function Brand({ compact = false }) {
  return <div className="brand"><span className="brand-mark"><RadioTower size={21}/></span><span><strong>MODZ <i>4</i> U</strong>{!compact && <small>STREAMING SERVICES</small>}</span></div>
}
