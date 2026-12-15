export type PoolFeed = 'trending' | 'new'

export interface MarketPool {
  id: string
  poolAddress: string
  name: string
  dex: string
  mint: string
  tokenSymbol: string
  logoUrl: string | null
  priceUsd: number | null
  change24h: number | null
  liquidityUsd: number | null
  volume24hUsd: number | null
}

export interface PoolPricePoint {
  timestamp: number
  priceUsd: number
}

export interface TokenInsight {
  mint: string
  name: string
  symbol: string
  logoUrl: string | null
  priceUsd: number | null
  change24h: number | null
  fdvUsd: number | null
  decimals: number | null
  liquidityUsd: number | null
  buys24h: number | null
  sells24h: number | null
  topHoldersPercent: number | null
  isVerified: boolean | null
  mintAuthorityDisabled: boolean | null
  freezeAuthorityDisabled: boolean | null
  organicScore: number | null
  organicScoreLabel: string | null
  auditUnavailable: boolean
  marketDataUnavailable: boolean
  description: string
  website: string | null
  twitter: string | null
  telegram: string | null
}

type JsonObject = Record<string, unknown>

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function object(value: unknown): JsonObject {
  return isObject(value) ? value : {}
}

function string(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null
}

function number(value: unknown): number | null {
  const parsed = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN
  return Number.isFinite(parsed) ? parsed : null
}

function field(source: JsonObject | null | undefined, key: string): JsonObject {
  return object(source?.[key])
}

function attributeNumber(attributes: JsonObject, key: string): number | null {
  return number(attributes[key])
}

function getProxyEndpoint(route: string, params: Record<string, string> = {}): string {
  const baseUrl = process.env.EXPO_PUBLIC_PROXY_URL?.trim()
  if (!baseUrl) {
    throw new Error('Market data is temporarily unavailable. Please try again later.')
  }

  let endpoint: URL
  try {
    endpoint = new URL(baseUrl)
  } catch {
    throw new Error('Market data is temporarily unavailable. Please try again later.')
  }

  endpoint.searchParams.set('route', route)
  for (const [key, value] of Object.entries(params)) {
    endpoint.searchParams.set(key, value)
  }
  return endpoint.toString()
}

async function getJson(url: string): Promise<unknown> {
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error('Market data is temporarily unavailable. Check your connection and try again.')
  }
  return response.json()
}

export async function fetchPoolFeed(feed: PoolFeed): Promise<MarketPool[]> {
  const payload = object(await getJson(getProxyEndpoint(feed)))
  const items = Array.isArray(payload.data) ? payload.data : []
  const included = Array.isArray(payload.included) ? payload.included : []
  const includedById = new Map(
    included
      .filter(isObject)
      .map((resource) => [string(resource.id), resource] as const)
      .filter((entry): entry is readonly [string, JsonObject] => entry[0] !== null),
  )

  return items.filter(isObject).flatMap((resource) => {
    const attributes = field(resource, 'attributes')
    const relationships = field(resource, 'relationships')
    const baseTokenId = string(field(field(relationships, 'base_token'), 'data').id)
    const dexId = string(field(field(relationships, 'dex'), 'data').id)
    const tokenAttributes = field(includedById.get(baseTokenId ?? ''), 'attributes')
    const dexAttributes = field(includedById.get(dexId ?? ''), 'attributes')
    const tokenMint = string(tokenAttributes.address) ?? string(tokenAttributes.token_address)
    const poolAddress = string(attributes.address) ?? string(resource.id)?.replace(/^solana_/, '')

    if (!tokenMint || !poolAddress) {
      return []
    }

    const priceChange = field(attributes, 'price_change_percentage')
    const volume = field(attributes, 'volume_usd')
    const tokenImage = field(tokenAttributes, 'image')

    return [
      {
        id: string(resource.id) ?? tokenMint,
        poolAddress,
        name: string(attributes.name) ?? `${string(tokenAttributes.symbol) ?? 'Unknown'} pool`,
        dex: string(dexAttributes.name) ?? dexId ?? 'DEX',
        mint: tokenMint,
        tokenSymbol: string(tokenAttributes.symbol) ?? 'TOKEN',
        logoUrl:
          string(tokenAttributes.image_url) ??
          string(tokenAttributes.logoURI) ??
          string(tokenImage.large) ??
          string(tokenImage.small),
        priceUsd: attributeNumber(attributes, 'base_token_price_usd'),
        change24h: number(priceChange.h24),
        liquidityUsd: attributeNumber(attributes, 'reserve_in_usd'),
        volume24hUsd: number(volume.h24),
      },
    ]
  })
}

export async function fetchPoolChart(poolAddress: string): Promise<PoolPricePoint[]> {
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(poolAddress)) {
    throw new Error('A valid Solana pool address is required to load chart data.')
  }

  const payload = object(await getJson(getProxyEndpoint('chart', { pool: poolAddress })))
  const attributes = field(field(payload, 'data'), 'attributes')
  const entries = Array.isArray(attributes.ohlcv_list) ? attributes.ohlcv_list : []
  const points = entries.flatMap((entry) => {
    if (!Array.isArray(entry) || entry.length < 5) {
      return []
    }

    const timestamp = number(entry[0])
    const priceUsd = number(entry[4])
    return timestamp !== null && priceUsd !== null ? [{ timestamp, priceUsd }] : []
  })

  points.sort((left, right) => left.timestamp - right.timestamp)
  if (points.length < 2) {
    throw new Error('Not enough 24-hour price history is available for this pool.')
  }

  return points
}

function firstString(value: unknown): string | null {
  if (!Array.isArray(value)) {
    return null
  }
  for (const item of value) {
    if (typeof item === 'string') {
      return item
    }
    if (isObject(item)) {
      const url = string(item.url)
      if (url) {
        return url
      }
    }
  }
  return null
}

function getTokenResource(payload: JsonObject, key: 'token' | 'info'): JsonObject {
  const section = field(payload, key)
  return field(section, 'data')
}

export async function fetchTokenInsight(mint: string): Promise<TokenInsight> {
  const payload = object(await getJson(getProxyEndpoint('token', { mint })))
  const token = getTokenResource(payload, 'token')
  const info = getTokenResource(payload, 'info')
  const tokenAttributes = field(token, 'attributes')
  const infoAttributes = field(info, 'attributes')
  const auditToken = field(payload, 'audit')
  const auditAttributes = field(auditToken, 'audit')
  const poolData = field(payload, 'pools').data
  const firstPool = Array.isArray(poolData) ? poolData.find(isObject) : undefined
  const poolAttributes = field(firstPool, 'attributes')
  const tokenTransactions = field(field(tokenAttributes, 'transactions'), 'h24')
  const transactions = Object.keys(tokenTransactions).length
    ? tokenTransactions
    : field(field(poolAttributes, 'transactions'), 'h24')
  const holders = field(tokenAttributes, 'holders')
  const infoHolders = field(infoAttributes, 'holders')
  const priceChanges = Object.keys(field(tokenAttributes, 'price_change_percentage')).length
    ? field(tokenAttributes, 'price_change_percentage')
    : field(poolAttributes, 'price_change_percentage')
  const topHoldersPercent =
    number(auditAttributes.topHoldersPercentage) ??
    number(tokenAttributes.top_10_holders_percentage) ??
    number(tokenAttributes.top_10_holder_percentage) ??
    number(holders.top_10_percentage) ??
    number(field(infoHolders, 'distribution_percentage').top_10)
  const social = field(infoAttributes, 'socials')
  const website = firstString(infoAttributes.websites) ?? string(infoAttributes.website)
  const twitterHandle =
    string(social.twitter) ?? string(infoAttributes.twitter_handle) ?? string(infoAttributes.twitter)
  const telegramHandle =
    string(social.telegram) ?? string(infoAttributes.telegram_handle) ?? string(infoAttributes.telegram)

  if (
    !Object.keys(tokenAttributes).length &&
    !Object.keys(infoAttributes).length &&
    !Object.keys(poolAttributes).length &&
    !Object.keys(auditToken).length
  ) {
    throw new Error('No market or audit data was found for this token. Check the mint and try again.')
  }

  return {
    mint,
    name: string(tokenAttributes.name) ?? string(infoAttributes.name) ?? string(auditToken.name) ?? 'Unknown token',
    symbol: string(tokenAttributes.symbol) ?? string(infoAttributes.symbol) ?? string(auditToken.symbol) ?? 'TOKEN',
    logoUrl:
      string(auditToken.icon) ??
      string(auditToken.logoURI) ??
      string(infoAttributes.image_url) ??
      string(tokenAttributes.image_url) ??
      string(field(infoAttributes, 'image').large) ??
      string(field(infoAttributes, 'image').small),
    priceUsd: attributeNumber(tokenAttributes, 'price_usd') ?? number(auditToken.usdPrice),
    change24h: number(priceChanges.h24) ?? number(field(auditToken, 'stats24h').priceChange),
    fdvUsd: attributeNumber(tokenAttributes, 'fdv_usd') ?? number(auditToken.fdv),
    decimals: attributeNumber(tokenAttributes, 'decimals') ?? number(auditToken.decimals),
    liquidityUsd:
      attributeNumber(tokenAttributes, 'total_reserve_in_usd') ??
      attributeNumber(tokenAttributes, 'reserve_in_usd') ??
      attributeNumber(poolAttributes, 'reserve_in_usd') ??
      number(auditToken.liquidity),
    buys24h: number(transactions.buys) ?? number(field(auditToken, 'stats24h').numBuys),
    sells24h: number(transactions.sells) ?? number(field(auditToken, 'stats24h').numSells),
    topHoldersPercent,
    isVerified: typeof auditToken.isVerified === 'boolean' ? auditToken.isVerified : null,
    mintAuthorityDisabled:
      typeof auditAttributes.mintAuthorityDisabled === 'boolean' ? auditAttributes.mintAuthorityDisabled : null,
    freezeAuthorityDisabled:
      typeof auditAttributes.freezeAuthorityDisabled === 'boolean' ? auditAttributes.freezeAuthorityDisabled : null,
    organicScore: number(auditToken.organicScore),
    organicScoreLabel: string(auditToken.organicScoreLabel),
    auditUnavailable: payload.auditUnavailable === true,
    marketDataUnavailable: payload.marketDataUnavailable === true,
    description: string(infoAttributes.description) ?? 'No project description is available.',
    website: website ?? string(auditToken.website),
    twitter: twitterHandle
      ? twitterHandle.startsWith('http')
        ? twitterHandle
        : `https://x.com/${twitterHandle.replace(/^@/, '')}`
      : string(auditToken.twitter),
    telegram: telegramHandle
      ? telegramHandle.startsWith('http')
        ? telegramHandle
        : `https://t.me/${telegramHandle.replace(/^@/, '')}`
      : null,
  }
}
