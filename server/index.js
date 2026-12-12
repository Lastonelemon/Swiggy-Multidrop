import crypto from 'node:crypto'
import express from 'express'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { createPodManager } from './pod-manager.js'

const app = express()
app.use(express.json())
const endpoint = new URL('https://mcp.swiggy.com/food')
const redirectUri = 'http://127.0.0.1:5173/callback'
const pods = createPodManager()
let pendingAuthorizationUrl = ''
let pendingTransport = null

// Tokens, the PKCE verifier, and client registration are kept in memory only.
// A local prototype restart clears them and requires a fresh Swiggy sign-in.
const oauth = {
  _clientInformation: undefined,
  _tokens: undefined,
  _codeVerifier: undefined,
  _state: undefined,
  get redirectUrl() { return redirectUri },
  get clientMetadata() {
    return {
      client_name: 'Swiggy Multidrop Prototype',
      redirect_uris: [redirectUri],
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
    }
  },
  clientInformation() { return this._clientInformation },
  saveClientInformation(value) { this._clientInformation = value },
  tokens() { return this._tokens },
  saveTokens(value) { this._tokens = value },
  state() {
    this._state = crypto.randomBytes(32).toString('base64url')
    return this._state
  },
  matchesState(value) {
    const valid = typeof value === 'string' && value.length > 0 && value === this._state
    this._state = undefined
    return valid
  },
  saveCodeVerifier(value) { this._codeVerifier = value },
  codeVerifier() {
    if (!this._codeVerifier) throw new Error('The PKCE verifier is missing. Restart Swiggy sign-in.')
    return this._codeVerifier
  },
  redirectToAuthorization(url) { pendingAuthorizationUrl = url.toString() },
  invalidateCredentials(scope) {
    if (scope === 'all' || scope === 'client') this._clientInformation = undefined
    if (scope === 'all' || scope === 'tokens') this._tokens = undefined
    if (scope === 'all' || scope === 'verifier') this._codeVerifier = undefined
  },
}

function createMcpClient() {
  const client = new Client({ name: 'multidrop-demo', version: '1.0.0' }, { capabilities: {} })
  const transport = new StreamableHTTPClientTransport(endpoint, { authProvider: oauth })
  return { client, transport }
}

async function withSwiggyMcp(fn) {
  if (!oauth.tokens()) throw new Error('Connect your Swiggy account first.')
  const { client, transport } = createMcpClient()
  try {
    await client.connect(transport)
    return await fn(client)
  } finally {
    await client.close().catch(() => {})
  }
}

app.get('/api/mcp/status', async (_req, res) => {
  if (!oauth.tokens()) return res.json({ status: 'not_logged_in', tools: [], error: 'Connect your Swiggy account to enable live search.' })
  try {
    const result = await withSwiggyMcp(client => client.listTools())
    res.json({ status: 'connected', tools: result.tools.map(tool => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })) })
  } catch (error) {
    res.json({ status: 'error', tools: [], error: error.message })
  }
})

app.post('/api/mcp/auth/start', async (_req, res) => {
  pendingAuthorizationUrl = ''
  const { client, transport } = createMcpClient()
  try {
    await client.connect(transport)
    const result = await client.listTools()
    await client.close().catch(() => {})
    return res.json({ status: 'connected', tools: result.tools.map(tool => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })) })
  } catch (error) {
    if (pendingAuthorizationUrl) {
      pendingTransport = transport
      return res.json({ status: 'authorization_required', authorizationUrl: pendingAuthorizationUrl })
    }
    await client.close().catch(() => {})
    return res.status(503).json({ status: 'error', error: error.message })
  }
})

app.post('/api/mcp/auth/finish', async (req, res) => {
  const { code, state } = req.body
  if (!pendingTransport || !code || !oauth.matchesState(state)) {
    return res.status(400).json({ status: 'error', error: 'This Swiggy sign-in is missing or expired. Start again from the prototype.' })
  }

  try {
    const transport = pendingTransport
    pendingTransport = null
    await transport.finishAuth(String(code))
    await transport.close().catch(() => {})
    const result = await withSwiggyMcp(client => client.listTools())
    res.json({ status: 'connected', tools: result.tools.map(tool => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })) })
  } catch (callbackError) {
    res.status(502).json({ status: 'error', error: `Swiggy sign-in could not finish: ${callbackError.message}` })
  }
})

app.get('/api/mcp/addresses', async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1)
    const result = await withSwiggyMcp(client => client.callTool({ name: 'get_addresses', arguments: { page, pageSize: 10 } }))
    if (result.isError) {
      const errorText = result.content?.map(item => item.text).filter(Boolean).join('\n')
      return res.status(502).json({ success: false, error: errorText || 'Swiggy could not load saved addresses.' })
    }
    const payload = result.structuredContent?.data || result.structuredContent
    if (payload?.success === false) return res.status(502).json({ success: false, error: payload.error?.message || 'Swiggy could not load saved addresses.' })
    res.json({ success: true, addresses: payload?.addresses || [], pagination: payload?.pagination || null, resolution: payload?.resolution || null })
  } catch (error) {
    res.status(503).json({ success: false, error: error.message })
  }
})

app.post('/api/mcp/search', async (req, res) => {
  try {
    const arguments_ = { query: String(req.body.query || 'burgers') }
    if (typeof req.body.addressId === 'string') arguments_.addressId = req.body.addressId
    const result = await withSwiggyMcp(client => client.callTool({
      name: 'search_restaurants',
      arguments: arguments_,
    }))
    if (result.isError) {
      const errorText = result.content?.map(item => item.text).filter(Boolean).join('\n')
      return res.status(502).json({ success: false, error: errorText || 'Swiggy search_restaurants returned an MCP tool error.', tools: ['search_restaurants'] })
    }
    res.json({ success: true, data: result.structuredContent || result.content, tools: ['search_restaurants'] })
  } catch (error) {
    res.status(503).json({ success: false, error: error.message })
  }
})

app.get('/api/pods', (_req, res) => res.json({ pods: pods.list() }))
app.post('/api/pods', (req, res) => { try { res.status(201).json({ pod: pods.create(req.body) }) } catch (error) { res.status(400).json({ error: error.message }) } })
app.post('/api/pods/:id/join', (req, res) => { try { res.json({ pod: pods.join(req.params.id, req.body) }) } catch (error) { res.status(409).json({ error: error.message }) } })
app.post('/api/pods/:id/transition', (req, res) => { try { res.json({ pod: pods.transition(req.params.id, req.body.status) }) } catch (error) { res.status(409).json({ error: error.message }) } })

setInterval(() => pods.refresh(), 1000).unref()
app.use(express.static('dist'))
app.use((_req, res) => res.sendFile(new URL('../dist/index.html', import.meta.url).pathname))
app.listen(8787, () => console.log('Multidrop Node.js server listening on http://localhost:8787'))

