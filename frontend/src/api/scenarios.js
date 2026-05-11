import client from './client'

export const getScenario = (botId) =>
  client.get(`/bots/${botId}/scenario`).then(r => r.data)

export const saveScenario = (botId, data) =>
  client.put(`/bots/${botId}/scenario`, data).then(r => r.data)

export const publishScenario = (botId) =>
  client.post(`/bots/${botId}/scenario/publish`).then(r => r.data)
