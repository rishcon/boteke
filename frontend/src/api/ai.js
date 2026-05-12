import axios from 'axios'
import client from './client'

// Dedicated client for AI requests — longer timeout for OpenAI generation
const aiClient = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
  timeout: 340000,
})
aiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

export const generateAIScenario = (botId, data) =>
  aiClient.post(`/bots/${botId}/ai/generate`, data).then(r => r.data)

export const applyAIScenario = (botId, draft) =>
  client.post(`/bots/${botId}/ai/apply`, { draft }).then(r => r.data)
