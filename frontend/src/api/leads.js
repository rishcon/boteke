import client from './client'
export const getLeads        = (botId, status) => client.get(`/bots/${botId}/leads`, { params: status ? { status } : {} }).then(r => r.data)
export const getLead         = (id)            => client.get(`/leads/${id}`).then(r => r.data)
export const updateLeadStatus= (id, status, comment) => client.put(`/leads/${id}/status`, { status, comment }).then(r => r.data)
