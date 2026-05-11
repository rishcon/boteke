import { Navigate, useParams } from 'react-router-dom'

export default function ConnectPage() {
  const { id } = useParams()
  return <Navigate to={`/bots/${id}/builder?panel=connect`} replace />
}
