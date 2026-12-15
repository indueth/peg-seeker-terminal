import Ionicons from '@expo/vector-icons/Ionicons'
import { useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { Pressable, Text, TextInput, View } from 'react-native'
import { useQuery } from '@tanstack/react-query'

import { fetchJupiterOrder } from '@/features/terminal/data-access/jupiter-api'
import { useTokenInsight } from '@/features/terminal/data-access/use-market-data'
import {
  formatTokenAmount,
  isValidSolanaAddress,
  quoteErrorMessage,
  toLamports,
} from '@/features/terminal/data-access/swap-helpers'
import { DataPanel, ErrorState, LoadingState, TerminalScreen } from '@/features/terminal/ui/terminal-ui'
import { TokenLogo } from '@/features/terminal/ui/token-logo'
import { colors, styles } from '@/features/terminal/ui/terminal-visuals'

const JUP_MINT = 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN'
const SOL_MINT = 'So11111111111111111111111111111111111111112'
const swapPanelStyle = {
  backgroundColor: '#101B2D',
  borderColor: '#17243A',
  borderRadius: 28,
  padding: 18,
}

export default function SwapPreviewScreen() {
  const params = useLocalSearchParams<{ mint?: string | string[] }>()
  const routeMint = Array.isArray(params.mint) ? params.mint[0] : params.mint
  const initialMint = routeMint ?? JUP_MINT
  const [mintSelection, setMintSelection] = useState(() => ({
    routeMint,
    outputMint: initialMint,
    mintInput: initialMint,
  }))
  const selection =
    mintSelection.routeMint === routeMint
      ? mintSelection
      : {
          routeMint,
          outputMint: initialMint,
          mintInput: initialMint,
        }
  const { mintInput, outputMint } = selection
  const [mintError, setMintError] = useState('')
  const [isEditingMint, setIsEditingMint] = useState(false)
  const [solAmount, setSolAmount] = useState('0')
  const [recipientAddress, setRecipientAddress] = useState('')
  const [debouncedRecipient, setDebouncedRecipient] = useState('')
  const [debouncedLamports, setDebouncedLamports] = useState<string | null>(null)
  const solToken = useTokenInsight(SOL_MINT)
  const token = useTokenInsight(outputMint)
  const recipient = recipientAddress.trim()
  const recipientError = recipient && !isValidSolanaAddress(recipient) ? 'Enter a valid Solana wallet address.' : ''
  const quote = useQuery({
    enabled: Boolean(debouncedLamports) && isValidSolanaAddress(outputMint) && !recipientError,
    queryFn: () =>
      fetchJupiterOrder({
        amount: debouncedLamports ?? '0',
        outputMint,
        receiver: debouncedRecipient || undefined,
      }),
    queryKey: ['jupiter-order-preview', outputMint, debouncedLamports, debouncedRecipient],
    refetchOnWindowFocus: false,
    retry: 0,
    staleTime: 15_000,
  })

  useEffect(() => {
    const timeout = setTimeout(() => setDebouncedLamports(toLamports(solAmount)), 500)
    return () => clearTimeout(timeout)
  }, [solAmount])

  useEffect(() => {
    const timeout = setTimeout(() => setDebouncedRecipient(recipient), 500)
    return () => clearTimeout(timeout)
  }, [recipient])

  const quotePrice =
    quote.data && token.data?.decimals !== null && token.data?.decimals !== undefined
      ? formatTokenAmount(quote.data.outAmount, token.data.decimals)
      : '—'

  function applyMint() {
    const nextMint = mintInput.trim()
    if (!isValidSolanaAddress(nextMint)) {
      setMintError('Enter a valid Solana mint address.')
      return
    }
    setMintSelection({ routeMint, outputMint: nextMint, mintInput: nextMint })
    setMintError('')
  }

  return (
    <TerminalScreen>
      <DataPanel style={swapPanelStyle}>
        <Text style={{ color: '#AFC4E4', fontSize: 14, fontWeight: '500' }}>You pay</Text>
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 12, marginTop: 10 }}>
          <TextInput
            accessibilityLabel="Amount of SOL to quote"
            keyboardType="decimal-pad"
            onChangeText={setSolAmount}
            style={{
              color: '#F6F8FC',
              flex: 1,
              fontSize: 38,
              fontWeight: '700',
              minHeight: 58,
              padding: 0,
            }}
            value={solAmount}
          />
          <View style={{ alignItems: 'flex-end', gap: 9 }}>
            <View
              style={{
                alignItems: 'center',
                backgroundColor: '#0A1322',
                borderRadius: 999,
                flexDirection: 'row',
                gap: 9,
                minHeight: 58,
                paddingHorizontal: 10,
              }}
            >
              <TokenLogo size={38} symbol="SOL" uri={solToken.data?.logoUrl} />
              <View style={{ gap: 2 }}>
                <Text style={{ color: '#F6F8FC', fontSize: 14, fontWeight: '800' }}>SOL</Text>
                <Text style={{ color: '#89A6D0', fontSize: 10 }}>Solana</Text>
              </View>
              <Ionicons color="#89A6D0" name="chevron-down" size={16} />
            </View>
            <Text style={{ color: '#89A6D0', fontSize: 11 }}>Connect wallet in Android to view balance</Text>
          </View>
        </View>
      </DataPanel>

      <View style={{ alignItems: 'center', height: 0, justifyContent: 'center', zIndex: 1 }}>
        <View
          style={{
            alignItems: 'center',
            backgroundColor: '#0A1322',
            borderColor: '#17243A',
            borderRadius: 18,
            borderWidth: 7,
            height: 58,
            justifyContent: 'center',
            width: 58,
          }}
        >
          <Ionicons color="#F6F8FC" name="swap-vertical" size={22} />
        </View>
      </View>

      <DataPanel style={swapPanelStyle}>
        <Text style={{ color: '#AFC4E4', fontSize: 14, fontWeight: '500' }}>You get</Text>
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 12, marginTop: 10 }}>
          <Text style={{ color: '#F6F8FC', flex: 1, fontSize: 38, fontWeight: '700' }}>
            {quote.data ? quotePrice : '0'}
          </Text>
          <Pressable
            accessibilityLabel={`Edit output token, currently ${token.data?.symbol ?? 'JUP'}`}
            accessibilityRole="button"
            onPress={() => setIsEditingMint((editing) => !editing)}
            style={({ pressed }) => [
              {
                alignItems: 'center',
                backgroundColor: '#0A1322',
                borderRadius: 999,
                flexDirection: 'row',
                gap: 8,
                minHeight: 58,
                paddingHorizontal: 10,
              },
              pressed && styles.pressed,
            ]}
          >
            <TokenLogo size={38} symbol={token.data?.symbol ?? 'JUP'} uri={token.data?.logoUrl} />
            <View style={{ gap: 2 }}>
              <Text style={{ color: '#F6F8FC', fontSize: 14, fontWeight: '800' }}>
                {token.data?.symbol.toUpperCase() ?? 'JUP'}
              </Text>
              <Text style={{ color: '#89A6D0', fontSize: 10 }}>Solana</Text>
            </View>
            <Ionicons color="#89A6D0" name="chevron-down" size={16} />
          </Pressable>
        </View>
        <Text style={{ color: '#89A6D0', fontSize: 11, marginTop: 10 }}>
          {token.data?.mint
            ? `${token.data.name} · ${token.data.mint.slice(0, 6)}…${token.data.mint.slice(-4)}`
            : 'Solana token'}
        </Text>
        {isEditingMint ? (
          <TextInput
            accessibilityLabel="Output Solana token mint"
            autoCapitalize="none"
            autoCorrect={false}
            onChangeText={(value) => {
              setMintSelection({ ...selection, mintInput: value })
              setMintError('')
            }}
            onEndEditing={applyMint}
            placeholder="Paste output token mint"
            placeholderTextColor="#7890B5"
            returnKeyType="done"
            style={{
              backgroundColor: '#0A1322',
              borderColor: mintError ? colors.danger : '#263754',
              borderRadius: 14,
              borderWidth: 1,
              color: '#F6F8FC',
              fontSize: 12,
              marginTop: 12,
              minHeight: 48,
              paddingHorizontal: 14,
            }}
            value={mintInput}
          />
        ) : null}
        {mintError ? <Text style={{ color: colors.danger, fontSize: 11, marginTop: 7 }}>{mintError}</Text> : null}
      </DataPanel>

      <View style={{ gap: 8 }}>
        <Text style={{ color: '#AFC4E4', fontSize: 14 }}>Send to another address</Text>
        <TextInput
          accessibilityLabel="Optional Solana recipient address"
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={setRecipientAddress}
          placeholder="Solana wallet address (optional)"
          placeholderTextColor="#7890B5"
          style={{
            backgroundColor: '#101B2D',
            borderColor: recipientError ? colors.danger : '#17243A',
            borderRadius: 18,
            borderWidth: 1,
            color: '#F6F8FC',
            fontSize: 13,
            minHeight: 58,
            paddingHorizontal: 16,
          }}
          value={recipientAddress}
        />
        {recipientError ? <Text style={{ color: colors.danger, fontSize: 11 }}>{recipientError}</Text> : null}
      </View>

      {quote.isLoading || quote.isFetching ? <LoadingState label="Finding the best Jupiter route…" /> : null}
      {quote.isError ? (
        <ErrorState message={quoteErrorMessage(quote.error)} onRetry={() => void quote.refetch()} />
      ) : null}
      {quote.data ? (
        <DataPanel style={swapPanelStyle}>
          <View style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ color: '#F6F8FC', fontSize: 13, fontWeight: '700' }}>Live quote</Text>
            <Text style={{ color: '#AFC4E4', fontSize: 10, fontWeight: '800' }}>JUPITER</Text>
          </View>
          <Text style={{ color: '#F6F8FC', fontSize: 24, fontWeight: '800', marginTop: 14 }}>
            {quotePrice} {token.data?.symbol.toUpperCase() ?? ''}
          </Text>
          <View style={{ gap: 10, marginTop: 14 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ color: colors.muted, fontSize: 11 }}>Slippage</Text>
              <Text style={{ color: colors.foreground, fontSize: 11, fontWeight: '700' }}>Auto (Jupiter)</Text>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ color: colors.muted, fontSize: 11 }}>Price impact</Text>
              <Text style={{ color: colors.foreground, fontSize: 11, fontWeight: '700' }}>
                {quote.data.priceImpact !== undefined
                  ? `${quote.data.priceImpact.toFixed(2)}%`
                  : quote.data.priceImpactPct
                    ? `${(Number(quote.data.priceImpactPct) * 100).toFixed(2)}%`
                    : '—'}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ color: colors.muted, fontSize: 11 }}>Route hops</Text>
              <Text style={{ color: colors.foreground, fontSize: 11, fontWeight: '700' }}>
                {quote.data.routePlan?.length ?? '—'}
              </Text>
            </View>
          </View>
        </DataPanel>
      ) : null}

      <DataPanel style={[swapPanelStyle, { flexDirection: 'row', gap: 10 }]}>
        <Ionicons color={colors.accent} name="phone-portrait-outline" size={18} />
        <Text style={{ color: colors.muted, flex: 1, fontSize: 11, lineHeight: 17 }}>
          Quotes work in this preview. Connect your Solana wallet in PEG on Android to approve and execute.
        </Text>
      </DataPanel>

      <Pressable
        accessibilityRole="button"
        disabled={!quote.data || quote.isFetching || Boolean(recipientError)}
        style={({ pressed }) => [
          {
            alignItems: 'center',
            backgroundColor: '#101B2D',
            borderColor: '#17243A',
            borderRadius: 20,
            borderWidth: 1,
            justifyContent: 'center',
            minHeight: 62,
          },
          pressed && styles.pressed,
        ]}
      >
        <Text style={{ color: '#AFC4E4', fontSize: 15, fontWeight: '700' }}>
          {!toLamports(solAmount)
            ? 'Enter an amount'
            : quote.isFetching
              ? 'Getting a quote…'
              : quote.data
                ? 'Open PEG on Android to approve'
                : 'Waiting for quote'}
        </Text>
      </Pressable>
    </TerminalScreen>
  )
}
