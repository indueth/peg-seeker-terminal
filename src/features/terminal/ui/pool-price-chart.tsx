import { Text, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'

import { usePoolChart } from '@/features/terminal/data-access/use-market-data'
import type { PoolPricePoint } from '@/features/terminal/data-access/coingecko-api'
import { colors } from '@/features/terminal/ui/terminal-visuals'

function createPath(points: PoolPricePoint[]): string {
  const prices = points.map((point) => point.priceUsd)
  const minimum = Math.min(...prices)
  const maximum = Math.max(...prices)
  const range = maximum - minimum || Math.max(maximum * 0.01, 1)

  return points
    .map((point, index) => {
      const x = (index / (points.length - 1)) * 300
      const y = 52 - ((point.priceUsd - minimum) / range) * 44
      return `${index === 0 ? 'M' : 'L'}${x.toFixed(2)},${y.toFixed(2)}`
    })
    .join(' ')
}

function formatPrice(value: number): string {
  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits: value < 1 ? 8 : 2,
    minimumFractionDigits: value < 1 ? 4 : 2,
  }).format(value)
}

export function PoolPriceChart({ poolAddress }: { poolAddress: string }) {
  const chart = usePoolChart(poolAddress)
  const points = chart.data ?? []

  if (chart.isLoading && points.length === 0) {
    return (
      <View style={{ marginTop: 16, minHeight: 55, justifyContent: 'center' }}>
        <Text style={{ color: colors.muted, fontSize: 10 }}>Loading 24H price chart…</Text>
      </View>
    )
  }

  if (chart.isError && points.length === 0) {
    return (
      <View style={{ marginTop: 16, minHeight: 55, justifyContent: 'center' }}>
        <Text style={{ color: colors.muted, fontSize: 10 }}>24H chart unavailable for this pool</Text>
      </View>
    )
  }

  if (points.length < 2) {
    return (
      <View style={{ marginTop: 16, minHeight: 55, justifyContent: 'center' }}>
        <Text style={{ color: colors.muted, fontSize: 10 }}>Not enough 24H history to chart yet</Text>
      </View>
    )
  }

  const firstPrice = points[0].priceUsd
  const lastPrice = points[points.length - 1].priceUsd
  const color = lastPrice >= firstPrice ? colors.green : colors.danger

  return (
    <View style={{ marginTop: 15 }}>
      <View style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ color: colors.muted, fontSize: 9, fontWeight: '700', letterSpacing: 0.8 }}>24H PRICE CHART</Text>
        <Text style={{ color, fontSize: 10, fontWeight: '700' }}>${formatPrice(lastPrice)}</Text>
      </View>
      <Svg
        accessibilityLabel={`24-hour token price chart, from $${formatPrice(firstPrice)} to $${formatPrice(lastPrice)}`}
        accessible
        height={48}
        preserveAspectRatio="none"
        style={{ marginTop: 5, width: '100%' }}
        viewBox="0 0 300 56"
      >
        <Path
          d={createPath(points)}
          fill="none"
          stroke={color}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2.5}
        />
      </Svg>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ color: colors.muted, fontSize: 8 }}>24H ago</Text>
        <Text style={{ color: colors.muted, fontSize: 8 }}>{chart.isFetching ? 'Updating…' : 'Live'}</Text>
      </View>
      {chart.isError ? (
        <Text style={{ color: colors.muted, fontSize: 9, marginTop: 4 }}>Last chart refresh failed</Text>
      ) : null}
    </View>
  )
}
