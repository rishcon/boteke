import client from './client'
export const getButtons   = (botId)     => client.get(`/bots/${botId}/buttons`).then(r => r.data)
export const createButton = (botId, d)  => client.post(`/bots/${botId}/buttons`, d).then(r => r.data)
export const updateButton = (id, d)     => client.put(`/buttons/${id}`, d).then(r => r.data)
export const deleteButton = (id)        => client.delete(`/buttons/${id}`)
