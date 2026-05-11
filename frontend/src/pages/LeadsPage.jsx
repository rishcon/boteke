import { Navigate, useParams } from 'react-router-dom'

export default function LeadsPage() {
  const { id } = useParams()
  return <Navigate to={`/bots/${id}/builder?panel=leads`} replace />
}
