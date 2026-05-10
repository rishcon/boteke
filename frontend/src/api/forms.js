import client from './client'
export const getForms       = (botId)    => client.get(`/bots/${botId}/forms`).then(r => r.data)
export const createForm     = (botId, d) => client.post(`/bots/${botId}/forms`, d).then(r => r.data)
export const updateForm     = (id, d)    => client.put(`/forms/${id}`, d).then(r => r.data)
export const deleteForm     = (id)       => client.delete(`/forms/${id}`)
export const createQuestion = (fId, d)  => client.post(`/forms/${fId}/questions`, d).then(r => r.data)
export const updateQuestion = (id, d)   => client.put(`/questions/${id}`, d).then(r => r.data)
export const deleteQuestion = (id)      => client.delete(`/questions/${id}`)
