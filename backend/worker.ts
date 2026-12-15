import { handleCoinGeckoRequest } from './api/cg'

type Environment = {
  COINGECKO_API_KEY?: string
  JUPITER_API_KEY?: string
}

export default {
  fetch(request: Request, env: Environment): Promise<Response> {
    return handleCoinGeckoRequest(request, env.COINGECKO_API_KEY, env.JUPITER_API_KEY)
  },
}
