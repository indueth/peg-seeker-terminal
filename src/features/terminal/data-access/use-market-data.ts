import { useQuery } from '@tanstack/react-query'

import { fetchPoolChart, fetchPoolFeed, fetchTokenInsight, type PoolFeed } from './coingecko-api'

export function useMarketPools(feed: PoolFeed) {
  return useQuery({
    queryFn: () => fetchPoolFeed(feed),
    queryKey: ['market-pools', feed],
    staleTime: 20_000,
  })
}

export function useTokenInsight(mint: string) {
  return useQuery({
    enabled: mint.length > 0,
    queryFn: () => fetchTokenInsight(mint),
    queryKey: ['token-insight', mint],
    staleTime: 20_000,
  })
}

export function usePoolChart(poolAddress: string) {
  return useQuery({
    enabled: poolAddress.length > 0,
    queryFn: () => fetchPoolChart(poolAddress),
    queryKey: ['pool-chart', poolAddress],
    refetchInterval: 60_000,
    refetchOnWindowFocus: false,
    retry: 0,
    staleTime: 45_000,
  })
}
