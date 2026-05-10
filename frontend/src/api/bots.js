import client from './client'
export const getBots          = ()         => client.get('/bots').then(r => r.data)
export const getBot           = (id)       => client.get(`/bots/${id}`).then(r => r.data)
export const createBot        = (data)     => client.post('/bots', data).then(r => r.data)
export const updateBot        = (id, data) => client.put(`/bots/${id}`, data).then(r => r.data)
export const deleteBot        = (id)       => client.delete(`/bots/${id}`)
export const connectBot       = (id, token)=> client.post(`/bots/${id}/connect`, { token }).then(r => r.data)
export const disconnectBot    = (id)       => client.post(`/bots/${id}/disconnect`).then(r => r.data)
export const generateAdminCode= (id)       => client.post(`/bots/${id}/admin-code`).then(r => r.data)
