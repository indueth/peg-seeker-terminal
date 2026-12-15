const JUPITER_API = 'https://api.jup.ag/swap/v2'

export interface JupiterOrder {
  inAmount: string
  outAmount: string
  requestId: string
  transaction: string | null
  priceImpact?: number
  priceImpactPct?: string
  feeBps?: number
  routePlan?: unknown[]
  [key: string]: unknown
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export async function fetchJupiterOrder({
  amount,
  outputMint,
  receiver,
  taker,
}: {
  amount: string
  outputMint: string
  receiver?: string
  taker?: string
}): Promise<JupiterOrder> {
  const url = new URL(`${JUPITER_API}/order`)
  url.searchParams.set('inputMint', 'So11111111111111111111111111111111111111112')
  url.searchParams.set('outputMint', outputMint)
  url.searchParams.set('amount', amount)
  if (receiver) {
    url.searchParams.set('receiver', receiver)
  }
  if (taker) {
    url.searchParams.set('taker', taker)
  }

  const response = await fetch(url)
  if (!response.ok) {
    if (response.status === 429) {
      throw new Error('Jupiter is rate-limiting quotes. Wait a few seconds, then retry.')
    }
    throw new Error('Unable to get a swap quote right now. Check your connection and try again.')
  }

  const payload: unknown = await response.json()
  if (
    !isObject(payload) ||
    typeof payload.inAmount !== 'string' ||
    typeof payload.outAmount !== 'string' ||
    typeof payload.requestId !== 'string' ||
    payload.requestId.length === 0 ||
    (payload.transaction !== null && typeof payload.transaction !== 'string')
  ) {
    throw new Error('The swap quote could not be verified. Please request a new quote.')
  }

  const order = payload as JupiterOrder
  if (taker && !order.transaction) {
    throw new Error('No route is available for this token and amount. Try a different amount or token.')
  }

  return order
}

export async function executeJupiterOrder({
  requestId,
  signedTransaction,
}: {
  requestId: string
  signedTransaction: string
}): Promise<string> {
  const response = await fetch(`${JUPITER_API}/execute`, {
    body: JSON.stringify({ requestId, signedTransaction }),
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    method: 'POST',
  })

  if (!response.ok) {
    throw new Error('The swap could not be submitted. Check your wallet activity before retrying.')
  }

  const payload: unknown = await response.json()
  if (!isObject(payload) || (payload.status !== 'Success' && payload.status !== 'Failed')) {
    throw new Error('The swap response could not be verified. Check your wallet activity before retrying.')
  }

  if (payload.status !== 'Success') {
    throw new Error('Jupiter could not complete this swap. Review your wallet activity before retrying.')
  }
  if (typeof payload.signature !== 'string' || payload.signature.length === 0) {
    throw new Error('No transaction confirmation was returned. Check your wallet activity before retrying.')
  }

  return payload.signature
}
