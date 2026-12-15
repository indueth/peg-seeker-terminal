import Ionicons from '@expo/vector-icons/Ionicons'
import { useMobileWallet, type Account } from '@wallet-ui/react-native-kit'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { Alert, Linking, Platform, Pressable, Text, TextInput, View } from 'react-native'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { useTokenInsight } from '@/features/terminal/data-access/use-market-data'
import type { TokenInsight } from '@/features/terminal/data-access/coingecko-api'
import {
  DataPanel,
  ErrorState,
  LoadingState,
  ScreenEyebrow,
  ScreenHeading,
  SectionHeading,
  TerminalScreen,
} from '@/features/terminal/ui/terminal-ui'
import { colors, styles } from '@/features/terminal/ui/terminal-visuals'
import { useWalletSignAndSendTransaction } from '@/features/wallet/data-access/use-wallet-sign-and-send-transaction'
import { useToast } from 'heroui-native/toast'

const JUP_MINT = 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN'
const BONK_MINT = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'
const SOLANA_MINT_PATTERN = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/

function formatUsd(value: number | null): string {
  if (value === null) {
    return 'Not available'
  }
  return new Intl.NumberFormat('en-US', {
    currency: 'USD',
    maximumFractionDigits: value < 1 ? 6 : 2,
    notation: value >= 1_000_000 ? 'compact' : 'standard',
    style: 'currency',
  }).format(value)
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <View
      style={{
        backgroundColor: colors.panelRaised,
        borderColor: colors.border,
        borderRadius: 13,
        borderWidth: 1,
        flex: 1,
        gap: 7,
        minHeight: 76,
        padding: 12,
      }}
    >
      <Text style={{ color: colors.muted, fontSize: 9, fontWeight: '700', letterSpacing: 0.7 }}>{label}</Text>
      <Text style={{ color: colors.foreground, fontSize: 15, fontWeight: '800' }}>{value}</Text>
    </View>
  )
}

function SocialLink({ label, url }: { label: string; url: string }) {
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => {
        void Linking.openURL(url).catch(() => {
          Alert.alert('Unable to open link', 'Check that your device has a browser available.')
        })
      }}
      style={({ pressed }) => [
        {
          alignItems: 'center',
          borderColor: colors.border,
          borderRadius: 11,
          borderWidth: 1,
          flexDirection: 'row',
          gap: 7,
          minHeight: 44,
          paddingHorizontal: 12,
        },
        pressed && styles.pressed,
      ]}
    >
      <Text style={{ color: colors.accent, fontSize: 12, fontWeight: '700' }}>{label}</Text>
      <Ionicons color={colors.muted} name="open-outline" size={12} />
    </Pressable>
  )
}

function AuditStampAction({
  account,
  insight,
  wallet,
}: {
  account: Account
  insight: TokenInsight
  wallet: ReturnType<typeof useMobileWallet>
}) {
  const { client } = useAppCluster()
  const { toast } = useToast()
  const stamp = useWalletSignAndSendTransaction({
    account,
    client,
    getTransactionSigner: wallet.getTransactionSigner,
  })

  async function handleStamp() {
    try {
      const signature = await stamp.mutateAsync(
        `SeekerTerminal Audit: ${insight.symbol} @ $${insight.priceUsd?.toString() ?? 'unknown'}`,
      )
      toast.show({
        description: `Transaction: ${signature}`,
        label: 'Audit stamped onchain',
        placement: 'bottom',
        variant: 'success',
      })
    } catch {
      toast.show({
        description: 'The audit stamp was not completed. Check your wallet and network, then try again.',
        label: 'Audit transaction failed',
        placement: 'bottom',
        variant: 'danger',
      })
    }
  }

  return (
    <Pressable
      accessibilityRole="button"
      disabled={stamp.isPending}
      onPress={() => void handleStamp()}
      style={({ pressed }) => [
        {
          alignItems: 'center',
          backgroundColor: colors.panel,
          borderColor: colors.border,
          borderRadius: 14,
          borderWidth: 1,
          flex: 1,
          flexDirection: 'row',
          gap: 8,
          justifyContent: 'center',
          minHeight: 52,
          paddingHorizontal: 12,
        },
        pressed && styles.pressed,
        stamp.isPending && { opacity: 0.55 },
      ]}
    >
      <Ionicons color={colors.accent} name="create-outline" size={17} />
      <Text style={{ color: colors.foreground, fontSize: 11, fontWeight: '800' }}>
        {stamp.isPending ? 'STAMPING…' : 'STAMP AUDIT'}
      </Text>
    </Pressable>
  )
}

function NativeWalletAuditAction({ insight }: { insight: TokenInsight }) {
  const wallet = useMobileWallet()
  if (!wallet.account) {
    return (
      <View
        style={{
          alignItems: 'center',
          backgroundColor: colors.panel,
          borderColor: colors.border,
          borderRadius: 14,
          borderWidth: 1,
          flexDirection: 'row',
          gap: 8,
          justifyContent: 'center',
          minHeight: 52,
        }}
      >
        <Ionicons color={colors.muted} name="wallet-outline" size={17} />
        <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>CONNECT WALLET TO STAMP AUDIT</Text>
      </View>
    )
  }

  return <AuditStampAction account={wallet.account} insight={insight} wallet={wallet} />
}

function TokenInsightCard({ insight }: { insight: TokenInsight }) {
  const hasRiskFlags =
    (insight.liquidityUsd !== null && insight.liquidityUsd < 50_000) ||
    (insight.topHoldersPercent !== null && insight.topHoldersPercent > 50) ||
    insight.isVerified === false ||
    insight.mintAuthorityDisabled === false ||
    insight.freezeAuthorityDisabled === false
  const checksIncomplete =
    insight.liquidityUsd === null ||
    insight.topHoldersPercent === null ||
    insight.isVerified === null ||
    insight.mintAuthorityDisabled === null ||
    insight.freezeAuthorityDisabled === null
  const riskColor = hasRiskFlags ? colors.danger : checksIncomplete ? colors.accent : colors.green
  const riskLabel = hasRiskFlags ? 'REVIEW FLAGS' : checksIncomplete ? 'PARTIAL CHECKS' : 'NO FLAGS'
  const socialLinks = [
    insight.website ? { label: 'Website', url: insight.website } : null,
    insight.twitter ? { label: 'X / Twitter', url: insight.twitter } : null,
    insight.telegram ? { label: 'Telegram', url: insight.telegram } : null,
  ].filter((link): link is { label: string; url: string } => link !== null)

  return (
    <>
      <DataPanel>
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 12 }}>
          <View
            style={{
              alignItems: 'center',
              backgroundColor: colors.accent,
              borderRadius: 15,
              height: 48,
              justifyContent: 'center',
              width: 48,
            }}
          >
            <Text style={{ color: colors.background, fontSize: 13, fontWeight: '900' }}>
              {insight.symbol.slice(0, 4).toUpperCase()}
            </Text>
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ color: colors.foreground, fontSize: 17, fontWeight: '800' }}>{insight.name}</Text>
            <Text style={{ color: colors.muted, fontSize: 11 }}>
              {insight.symbol.toUpperCase()} · {insight.mint.slice(0, 5)}…{insight.mint.slice(-5)}
            </Text>
          </View>
          <View
            style={{
              backgroundColor: `${riskColor}1A`,
              borderColor: `${riskColor}66`,
              borderRadius: 10,
              borderWidth: 1,
              paddingHorizontal: 9,
              paddingVertical: 7,
            }}
          >
            <Text style={{ color: riskColor, fontSize: 9, fontWeight: '900', letterSpacing: 0.6 }}>{riskLabel}</Text>
          </View>
        </View>
        <View style={{ marginTop: 18 }}>
          <Text style={{ color: colors.muted, fontSize: 10, fontWeight: '700', letterSpacing: 1 }}>TOKEN PRICE</Text>
          <Text style={{ color: colors.foreground, fontSize: 28, fontWeight: '800', marginTop: 5 }}>
            {formatUsd(insight.priceUsd)}
          </Text>
          <Text
            style={{
              color: insight.change24h !== null && insight.change24h < 0 ? colors.danger : colors.green,
              fontSize: 11,
              fontWeight: '700',
              marginTop: 4,
            }}
          >
            {insight.change24h === null
              ? '24H CHANGE —'
              : `${insight.change24h > 0 ? '+' : ''}${insight.change24h.toFixed(2)}% 24H`}
          </Text>
        </View>
      </DataPanel>

      <View style={{ flexDirection: 'row', gap: 9 }}>
        <Metric label="FDV" value={formatUsd(insight.fdvUsd)} />
        <Metric label="LIQUIDITY" value={formatUsd(insight.liquidityUsd)} />
      </View>
      <View style={{ flexDirection: 'row', gap: 9 }}>
        <Metric label="24H BUYS" value={insight.buys24h?.toLocaleString() ?? '—'} />
        <Metric label="24H SELLS" value={insight.sells24h?.toLocaleString() ?? '—'} />
      </View>
      <DataPanel>
        <SectionHeading title="Token checks" />
        <View style={{ alignItems: 'baseline', flexDirection: 'row', gap: 7, marginTop: 13 }}>
          <Text style={{ color: colors.foreground, fontSize: 24, fontWeight: '800' }}>
            {insight.topHoldersPercent === null ? 'N/A' : `${insight.topHoldersPercent.toFixed(1)}%`}
          </Text>
          <Text style={{ color: colors.muted, fontSize: 11 }}>top holder share</Text>
        </View>
        <View style={{ gap: 8, marginTop: 15 }}>
          {(
            [
              ['Verified listing', insight.isVerified],
              ['Mint authority disabled', insight.mintAuthorityDisabled],
              ['Freeze authority disabled', insight.freezeAuthorityDisabled],
            ] as const
          ).map(([label, value]) => (
            <View key={String(label)} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ color: colors.muted, fontSize: 11 }}>{String(label)}</Text>
              <Text style={{ color: colors.foreground, fontSize: 11, fontWeight: '700' }}>
                {value === null ? 'Not reported' : value ? 'Yes' : 'No'}
              </Text>
            </View>
          ))}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ color: colors.muted, fontSize: 11 }}>Organic score</Text>
            <Text style={{ color: colors.foreground, fontSize: 11, fontWeight: '700' }}>
              {insight.organicScore === null
                ? 'Not reported'
                : `${insight.organicScore.toFixed(1)}${insight.organicScoreLabel ? ` · ${insight.organicScoreLabel}` : ''}`}
            </Text>
          </View>
        </View>
        <Text style={{ color: colors.muted, fontSize: 10, lineHeight: 15, marginTop: 11 }}>
          These public-data signals are not a guarantee of safety. Always verify the mint and wallet transaction.
        </Text>
        {insight.auditUnavailable ? (
          <Text style={{ color: colors.accent, fontSize: 10, lineHeight: 15, marginTop: 8 }}>
            Jupiter token-audit data is temporarily unavailable; unavailable checks are not treated as safe.
          </Text>
        ) : null}
        {insight.marketDataUnavailable ? (
          <Text style={{ color: colors.accent, fontSize: 10, lineHeight: 15, marginTop: 8 }}>
            Some GeckoTerminal market details are unavailable; the displayed audit may be partial.
          </Text>
        ) : null}
      </DataPanel>
      <DataPanel>
        <SectionHeading title="Project notes" />
        <Text style={{ color: colors.muted, fontSize: 12, lineHeight: 19, marginTop: 10 }}>{insight.description}</Text>
        {socialLinks.length > 0 ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
            {socialLinks.map((link) => (
              <SocialLink key={link.label} {...link} />
            ))}
          </View>
        ) : null}
      </DataPanel>
    </>
  )
}

export default function XrayScreen() {
  const params = useLocalSearchParams<{ mint?: string | string[] }>()
  const routeMint = Array.isArray(params.mint) ? params.mint[0] : params.mint
  const [mintSelection, setMintSelection] = useState(() => ({
    routeMint,
    input: routeMint ?? '',
    activeMint: routeMint ?? '',
  }))
  const selection =
    mintSelection.routeMint === routeMint
      ? mintSelection
      : {
          routeMint,
          input: routeMint ?? '',
          activeMint: routeMint ?? '',
        }
  const { activeMint, input } = selection
  const [inputError, setInputError] = useState('')
  const router = useRouter()
  const insight = useTokenInsight(activeMint)

  function scanMint(value = input) {
    const mint = value.trim()
    if (!SOLANA_MINT_PATTERN.test(mint)) {
      setInputError('Enter a valid Solana mint address.')
      return
    }
    setMintSelection({ routeMint, input: mint, activeMint: mint })
    setInputError('')
  }

  return (
    <TerminalScreen>
      <ScreenEyebrow>SECURITY CHECK / SOLANA</ScreenEyebrow>
      <ScreenHeading subtitle="Inspect token liquidity, activity, and project metadata before trading." title="X-Ray" />

      <DataPanel>
        <Text style={{ color: colors.foreground, fontSize: 12, fontWeight: '700', marginBottom: 9 }}>
          Solana token mint
        </Text>
        <TextInput
          accessibilityLabel="Solana token mint address"
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={(value) => {
            setMintSelection({ ...selection, input: value })
            setInputError('')
          }}
          onSubmitEditing={() => scanMint()}
          placeholder="Paste a mint address"
          placeholderTextColor={colors.muted}
          returnKeyType="search"
          style={{
            backgroundColor: colors.panelRaised,
            borderColor: inputError ? colors.danger : colors.border,
            borderRadius: 12,
            borderWidth: 1,
            color: colors.foreground,
            fontSize: 12,
            minHeight: 48,
            paddingHorizontal: 12,
          }}
          value={input}
        />
        {inputError ? <Text style={{ color: colors.danger, fontSize: 11, marginTop: 7 }}>{inputError}</Text> : null}
        <Pressable
          accessibilityRole="button"
          onPress={() => scanMint()}
          style={({ pressed }) => [
            {
              alignItems: 'center',
              backgroundColor: colors.accent,
              borderRadius: 12,
              justifyContent: 'center',
              marginTop: 10,
              minHeight: 48,
            },
            pressed && styles.pressed,
          ]}
        >
          <Text style={{ color: colors.background, fontSize: 12, fontWeight: '900', letterSpacing: 0.5 }}>
            SCAN TOKEN
          </Text>
        </Pressable>
        <Text style={{ color: colors.muted, fontSize: 10, fontWeight: '700', marginTop: 14 }}>QUICK TEST</Text>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
          {[
            { mint: JUP_MINT, symbol: 'JUP' },
            { mint: BONK_MINT, symbol: 'BONK' },
          ].map(({ mint, symbol }) => (
            <Pressable
              accessibilityRole="button"
              key={symbol}
              onPress={() => scanMint(mint)}
              style={({ pressed }) => [
                {
                  alignItems: 'center',
                  borderColor: colors.border,
                  borderRadius: 11,
                  borderWidth: 1,
                  justifyContent: 'center',
                  minHeight: 42,
                  minWidth: 78,
                  paddingHorizontal: 12,
                },
                pressed && styles.pressed,
              ]}
            >
              <Text style={{ color: colors.accent, fontSize: 11, fontWeight: '800' }}>{symbol}</Text>
            </Pressable>
          ))}
        </View>
      </DataPanel>

      {activeMint && insight.isLoading ? <LoadingState label="Auditing token data…" /> : null}
      {activeMint && insight.isError ? (
        <ErrorState
          message="Token data could not be loaded. Check your connection and try again."
          onRetry={() => void insight.refetch()}
        />
      ) : null}
      {insight.data ? (
        <>
          <TokenInsightCard insight={insight.data} />
          <View style={{ gap: 9 }}>
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                router.push({
                  pathname: '/(tabs)/swap',
                  params: { mint: insight.data.mint },
                })
              }
              style={({ pressed }) => [
                {
                  alignItems: 'center',
                  backgroundColor: colors.accent,
                  borderRadius: 14,
                  flexDirection: 'row',
                  gap: 9,
                  justifyContent: 'center',
                  minHeight: 52,
                },
                pressed && styles.pressed,
              ]}
            >
              <Ionicons color={colors.background} name="swap-horizontal" size={18} />
              <Text style={{ color: colors.background, fontSize: 12, fontWeight: '900' }}>TRADE ON SWAP TAB</Text>
            </Pressable>
            {Platform.OS === 'web' ? null : <NativeWalletAuditAction insight={insight.data} />}
          </View>
        </>
      ) : null}
    </TerminalScreen>
  )
}
