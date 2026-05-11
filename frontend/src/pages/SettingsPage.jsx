import { Navigate, useParams } from 'react-router-dom'

export default function SettingsPage() {
  const { id } = useParams()
  return <Navigate to={`/bots/${id}/builder?panel=settings`} replace />
}
