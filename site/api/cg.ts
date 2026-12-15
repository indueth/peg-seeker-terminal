const COINGECKO_PRO_API_BASE = 'https://pro-api.coingecko.com/api/v3'
const GECKOTERMINAL_API_BASE = 'https://api.geckoterminal.com/api/v2'
const JUPITER_TOKENS_API_BASE = 'https://api.jup.ag/tokens/v2'
const CACHE_CONTROL = 'public, s-maxage=20'
const SOLANA_MINT_PATTERN = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/

type Environment = {
  COINGECKO_API_KEY?: string
  JUPITER_API_KEY?: string
}

type VercelRequest = {
  method?: string
  url?: string
  headers: {
    host?: string | string[]
    [header: string]: string | string[] | undefined
  }
}

type VercelResponse = {
  statusCode: number
  setHeader(name: string, value: string): void
  end(body?: string): void
}

type CloudflareContext = {
  request: Request
  env: Environment
}

function getNodeApiKey(): string | undefined {
  const nodeGlobal = globalThis as typeof globalThis & {
    process?: { env?: Environment }
  }

  return nodeGlobal.process?.env?.COINGECKO_API_KEY
}

function getNodeJupiterApiKey(): string | undefined {
  const nodeGlobal = globalThis as typeof globalThis & {
    process?: { env?: Environment }
  }

  return nodeGlobal.process?.env?.JUPITER_API_KEY
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Cache-Control': CACHE_CONTROL,
      'Content-Type': 'application/json; charset=utf-8',
    },
  })
}

async function fetchMarketData(path: string, apiKey?: string): Promise<unknown> {
  const isPro = Boolean(apiKey)
  const baseUrl = isPro ? COINGECKO_PRO_API_BASE : GECKOTERMINAL_API_BASE
  const apiPath = isPro ? path : path.replace(/^\/onchain/, '')
  const headers: Record<string, string> = { Accept: 'application/json' }

  if (apiKey) {
    headers['x-cg-pro-api-key'] = apiKey
  }

  const response = await fetch(`${baseUrl}${apiPath}`, { headers })

  if (!response.ok) {
    console.error(`Market data request failed with status ${response.status}`)
    throw new Error('Market data request failed')
  }

  return response.json()
}

async function fetchJupiterTokenAudit(mint: string, apiKey?: string): Promise<unknown> {
  const url = new URL(`${JUPITER_TOKENS_API_BASE}/search`)
  url.searchParams.set('query', mint)
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (apiKey) {
    headers['x-api-key'] = apiKey
  }

  const response = await fetch(url, { headers })
  if (!response.ok) {
    throw new Error(`Jupiter token audit request failed with status ${response.status}`)
  }

  const payload: unknown = await response.json()
  if (!Array.isArray(payload)) {
    throw new Error('Jupiter token audit response was invalid')
  }

  return (
    payload.find(
      (token) =>
        typeof token === 'object' && token !== null && !Array.isArray(token) && 'id' in token && token.id === mint,
    ) ?? null
  )
}

export async function handleCoinGeckoRequest(
  request: Request,
  apiKey: string | undefined,
  jupiterApiKey?: string,
): Promise<Response> {
  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Cache-Control': CACHE_CONTROL,
      },
    })
  }

  if (request.method !== 'GET') {
    return jsonResponse({ error: 'Method not allowed' }, 405)
  }

  const url = new URL(request.url)
  const route = url.searchParams.get('route')

  try {
    if (route === 'trending' || route === 'new') {
      const poolRoute = route === 'trending' ? 'trending_pools' : 'new_pools'
      const data = await fetchMarketData(
        `/onchain/networks/solana/${poolRoute}?include=base_token,quote_token,dex`,
        apiKey,
      )
      return jsonResponse(data)
    }

    if (route === 'chart') {
      const pool = url.searchParams.get('pool')
      if (!pool || !SOLANA_MINT_PATTERN.test(pool)) {
        return jsonResponse({ error: 'A valid Solana pool address is required' }, 400)
      }

      const data = await fetchMarketData(
        `/onchain/networks/solana/pools/${pool}/ohlcv/hour?aggregate=1&limit=24&currency=usd&token=base`,
        apiKey,
      )
      return jsonResponse(data)
    }

    if (route === 'token') {
      const mint = url.searchParams.get('mint')
      if (!mint || !SOLANA_MINT_PATTERN.test(mint)) {
        return jsonResponse({ error: 'A valid Solana mint address is required' }, 400)
      }

      const [tokenResult, infoResult, poolsResult, auditResult] = await Promise.allSettled([
        fetchMarketData(`/onchain/networks/solana/tokens/${mint}`, apiKey),
        fetchMarketData(`/onchain/networks/solana/tokens/${mint}/info`, apiKey),
        fetchMarketData(`/onchain/networks/solana/tokens/${mint}/pools?page=1`, apiKey),
        fetchJupiterTokenAudit(mint, jupiterApiKey),
      ])

      const marketResults = [tokenResult, infoResult, poolsResult]
      const marketDataUnavailable = marketResults.some((result) => result.status === 'rejected')
      if (tokenResult.status === 'rejected') {
        console.error('Market token request failed:', tokenResult.reason)
      }
      if (infoResult.status === 'rejected') {
        console.error('Market token info request failed:', infoResult.reason)
      }
      if (poolsResult.status === 'rejected') {
        console.error('Market token pools request failed:', poolsResult.reason)
      }
      if (auditResult.status === 'rejected') {
        console.error('Jupiter token audit request failed:', auditResult.reason)
      }

      return jsonResponse({
        token: tokenResult.status === 'fulfilled' ? tokenResult.value : null,
        info: infoResult.status === 'fulfilled' ? infoResult.value : null,
        pools: poolsResult.status === 'fulfilled' ? poolsResult.value : null,
        audit: auditResult.status === 'fulfilled' ? auditResult.value : null,
        auditUnavailable: auditResult.status === 'rejected',
        marketDataUnavailable,
      })
    }

    return jsonResponse({ error: 'Unsupported route' }, 400)
  } catch (error) {
    console.error('Market data proxy request failed:', error)
    return jsonResponse({ error: 'Unable to retrieve market data' }, 502)
  }
}

export async function onRequest(context: CloudflareContext): Promise<Response> {
  return handleCoinGeckoRequest(
    context.request,
    context.env.COINGECKO_API_KEY ?? getNodeApiKey(),
    context.env.JUPITER_API_KEY ?? getNodeJupiterApiKey(),
  )
}

export default async function handler(request: VercelRequest, response: VercelResponse): Promise<void> {
  const hostValue = request.headers.host
  const host = Array.isArray(hostValue) ? hostValue[0] : hostValue
  const protocolValue = request.headers['x-forwarded-proto']
  const protocol = Array.isArray(protocolValue) ? protocolValue[0] : protocolValue
  const requestUrl = new URL(request.url ?? '/', `${protocol ?? 'https'}://${host ?? 'localhost'}`)
  const result = await handleCoinGeckoRequest(
    new Request(requestUrl, { method: request.method ?? 'GET' }),
    getNodeApiKey(),
    getNodeJupiterApiKey(),
  )

  response.statusCode = result.status
  result.headers.forEach((value, name) => response.setHeader(name, value))
  response.end(await result.text())
}
