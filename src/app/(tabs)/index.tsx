import Ionicons from '@expo/vector-icons/Ionicons'
import { useRouter } from 'expo-router'
import { useMemo, useState } from 'react'
import { Pressable, RefreshControl, Text, View } from 'react-native'

import { useMarketPools } from '@/features/terminal/data-access/use-market-data'
import type { MarketPool, PoolFeed } from '@/features/terminal/data-access/coingecko-api'
import { PoolPriceChart } from '@/features/terminal/ui/pool-price-chart'
import {
  DataPanel,
  ErrorState,
  LoadingState,
  ScreenEyebrow,
  ScreenHeading,
  SectionHeading,
  TerminalScreen,
} from '@/features/terminal/ui/terminal-ui'
import { TokenLogo } from '@/features/terminal/ui/token-logo'
import { colors, styles } from '@/features/terminal/ui/terminal-visuals'

function formatUsd(value: number | null): string {
  if (value === null) {
    return '—'
  }
  return new Intl.NumberFormat('en-US', {
    currency: 'USD',
    maximumFractionDigits: value < 1 ? 6 : 2,
    notation: value >= 1_000_000 ? 'compact' : 'standard',
    style: 'currency',
  }).format(value)
}

function formatPercent(value: number | null): string {
  if (value === null) {
    return '—'
  }
  return `${value > 0 ? '+' : ''}${value.toFixed(2)}%`
}

function PoolCard({ onPress, pool }: { pool: MarketPool; onPress: () => void }) {
  const changeColor = pool.change24h === null ? colors.muted : pool.change24h >= 0 ? colors.green : colors.danger

  return (
    <Pressable
      accessibilityHint={`Open X-Ray audit for ${pool.tokenSymbol}`}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [pressed && styles.pressed]}
    >
      <DataPanel>
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 12 }}>
          <TokenLogo size={44} symbol={pool.tokenSymbol} uri={pool.logoUrl} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text numberOfLines={1} style={{ color: colors.foreground, fontSize: 14, fontWeight: '700' }}>
              {pool.name}
            </Text>
            <Text style={{ color: colors.muted, fontSize: 11 }}>{pool.tokenSymbol.toUpperCase()}</Text>
          </View>
          <View style={{ alignItems: 'flex-end', gap: 5 }}>
            <Text style={{ color: colors.foreground, fontSize: 14, fontWeight: '700' }}>
              {formatUsd(pool.priceUsd)}
            </Text>
            <Text style={{ color: changeColor, fontSize: 11, fontWeight: '700' }}>
              {formatPercent(pool.change24h)} · 24H
            </Text>
          </View>
        </View>
        <PoolPriceChart poolAddress={pool.poolAddress} />
        <View
          style={{
            borderTopColor: colors.border,
            borderTopWidth: 1,
            flexDirection: 'row',
            marginTop: 15,
            paddingTop: 12,
          }}
        >
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ color: colors.muted, fontSize: 9, fontWeight: '700', letterSpacing: 0.8 }}>LIQUIDITY</Text>
            <Text style={{ color: colors.foreground, fontSize: 12, fontWeight: '600' }}>
              {formatUsd(pool.liquidityUsd)}
            </Text>
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ color: colors.muted, fontSize: 9, fontWeight: '700', letterSpacing: 0.8 }}>24H VOLUME</Text>
            <Text style={{ color: colors.foreground, fontSize: 12, fontWeight: '600' }}>
              {formatUsd(pool.volume24hUsd)}
            </Text>
          </View>
          <View style={{ alignItems: 'flex-end', gap: 4 }}>
            <Text style={{ color: colors.muted, fontSize: 9, fontWeight: '700', letterSpacing: 0.8 }}>DEX</Text>
            <Text numberOfLines={1} style={{ color: colors.accent, fontSize: 11, fontWeight: '700', maxWidth: 90 }}>
              {pool.dex}
            </Text>
          </View>
        </View>
      </DataPanel>
    </Pressable>
  )
}

export default function RadarScreen() {
  const router = useRouter()
  const [feed, setFeed] = useState<PoolFeed>('trending')
  const [showAll, setShowAll] = useState(false)
  const pools = useMarketPools(feed)
  const visiblePools = useMemo(
    () => (showAll ? (pools.data ?? []) : (pools.data ?? []).filter((pool) => (pool.liquidityUsd ?? 0) >= 1_000)),
    [pools.data, showAll],
  )

  return (
    <TerminalScreen
      refreshControl={
        <RefreshControl
          colors={[colors.accent]}
          onRefresh={() => void pools.refetch()}
          refreshing={pools.isRefetching}
          tintColor={colors.accent}
        />
      }
    >
      <ScreenEyebrow>MARKET SCANNER / SOLANA</ScreenEyebrow>
      <ScreenHeading subtitle="Find active liquidity before you make a move." title="Radar" />

      <View style={{ flexDirection: 'row', gap: 8 }}>
        {(['trending', 'new'] as const).map((value) => {
          const selected = feed === value
          const label = value === 'trending' ? 'Trending pools' : 'New pools'
          return (
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              key={value}
              onPress={() => setFeed(value)}
              style={({ pressed }) => [
                {
                  alignItems: 'center',
                  backgroundColor: selected ? colors.accent : colors.panel,
                  borderColor: selected ? colors.accent : colors.border,
                  borderRadius: 14,
                  borderWidth: 1,
                  flex: 1,
                  justifyContent: 'center',
                  minHeight: 48,
                  paddingHorizontal: 10,
                },
                pressed && styles.pressed,
              ]}
            >
              <Text
                style={{
                  color: selected ? colors.background : colors.muted,
                  fontSize: 12,
                  fontWeight: '800',
                }}
              >
                {label}
              </Text>
            </Pressable>
          )
        })}
      </View>

      <DataPanel style={{ paddingVertical: 11 }}>
        <View style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }}>
          <View style={{ alignItems: 'center', flexDirection: 'row', gap: 8 }}>
            <Ionicons color={colors.accent} name="funnel-outline" size={16} />
            <Text style={{ color: colors.foreground, fontSize: 12, fontWeight: '600' }}>Min. liquidity $1,000</Text>
          </View>
          <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: showAll }}
            onPress={() => setShowAll((value) => !value)}
            style={({ pressed }) => [
              {
                alignItems: 'center',
                backgroundColor: showAll ? colors.accent : colors.panelRaised,
                borderColor: showAll ? colors.accent : colors.border,
                borderRadius: 10,
                borderWidth: 1,
                flexDirection: 'row',
                gap: 6,
                justifyContent: 'center',
                minHeight: 40,
                paddingHorizontal: 11,
              },
              pressed && styles.pressed,
            ]}
          >
            <Text style={{ color: showAll ? colors.background : colors.foreground, fontSize: 11, fontWeight: '700' }}>
              Show all
            </Text>
          </Pressable>
        </View>
      </DataPanel>

      <SectionHeading
        action={
          <View style={{ alignItems: 'center', flexDirection: 'row', gap: 5 }}>
            <View style={{ backgroundColor: colors.green, borderRadius: 4, height: 7, width: 7 }} />
            <Text style={{ color: colors.muted, fontSize: 10, fontWeight: '700' }}>LIVE FEED</Text>
          </View>
        }
        title={feed === 'trending' ? 'Trending right now' : 'Recently created'}
      />

      {pools.isLoading ? <LoadingState label="Scanning Solana liquidity…" /> : null}
      {pools.isError ? (
        <ErrorState
          message="Market data could not be loaded. Check your connection and try again."
          onRetry={() => void pools.refetch()}
        />
      ) : null}
      {pools.isSuccess && visiblePools.length === 0 ? (
        <DataPanel>
          <Text style={{ color: colors.foreground, fontSize: 14, fontWeight: '700' }}>No pools match this filter</Text>
          <Text style={{ color: colors.muted, fontSize: 12, lineHeight: 18, marginTop: 6 }}>
            Try showing all pools or refresh the market feed.
          </Text>
        </DataPanel>
      ) : null}
      {visiblePools.map((pool) => (
        <PoolCard
          key={pool.id}
          onPress={() =>
            router.push({
              pathname: '/(tabs)/xray',
              params: { mint: pool.mint },
            })
          }
          pool={pool}
        />
      ))}
    </TerminalScreen>
  )
}
