import Ionicons from '@expo/vector-icons/Ionicons'
import type { Address } from '@solana/kit'
import { getBase64Decoder, getBase64Encoder, getTransactionCodec } from '@solana/kit'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { Platform, Pressable, Text, TextInput, View } from 'react-native'
import { useQuery } from '@tanstack/react-query'
import { useToast } from 'heroui-native/toast'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { executeJupiterOrder, fetchJupiterOrder } from '@/features/terminal/data-access/jupiter-api'
import type { JupiterOrder } from '@/features/terminal/data-access/jupiter-api'
import { useTokenInsight } from '@/features/terminal/data-access/use-market-data'
import {
  formatTokenAmount,
  isValidSolanaAddress,
  quoteErrorMessage,
  toLamports,
} from '@/features/terminal/data-access/swap-helpers'
import { DataPanel, ErrorState, LoadingState, TerminalScreen } from '@/features/terminal/ui/terminal-ui'
import { colors, styles } from '@/features/terminal/ui/terminal-visuals'
import { TokenLogo } from '@/features/terminal/ui/token-logo'
import { useGetBalance } from '@/features/wallet/data-access/use-get-balance'

const JUP_MINT = 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN'
const SOL_MINT = 'So11111111111111111111111111111111111111112'
const swapPanelStyle = {
  backgroundColor: '#101B2D',
  borderColor: '#17243A',
  borderRadius: 28,
  padding: 18,
}

function SolBalance({ address }: { address: Address }) {
  const balance = useGetBalance(address)
  const lamports = balance.data?.value
  const balanceText =
    lamports !== undefined
      ? `${formatTokenAmount(lamports.toString(), 9)} SOL`
      : balance.isError
        ? 'Balance unavailable'
        : 'Loading balance…'

  return <Text style={{ color: '#89A6D0', fontSize: 11 }}>Balance {balanceText}</Text>
}

async function submitSwap({
  order,
  wallet,
}: {
  order: JupiterOrder
  wallet: ReturnType<typeof useMobileWallet>
}): Promise<string> {
  if (!order.transaction) {
    throw new Error('Jupiter did not return a signable transaction for this order.')
  }

  const transactionBytes = getBase64Encoder().encode(order.transaction)
  const transaction = getTransactionCodec().decode(transactionBytes)
  const signedTransaction = await wallet.signTransactions(transaction)
  const signedBytes = getTransactionCodec().encode(signedTransaction)
  const signedTransactionBase64 = getBase64Decoder().decode(signedBytes)
  return executeJupiterOrder({ requestId: order.requestId, signedTransaction: signedTransactionBase64 })
}

export default function SwapScreen() {
  const params = useLocalSearchParams<{ mint?: string | string[] }>()
  const routeMint = Array.isArray(params.mint) ? params.mint[0] : params.mint
  const [mintSelection, setMintSelection] = useState(() => ({
    routeMint,
    mint: routeMint ?? JUP_MINT,
  }))
  const outputMint = mintSelection.routeMint === routeMint ? mintSelection.mint : (routeMint ?? JUP_MINT)
  const [isEditingMint, setIsEditingMint] = useState(false)
  const [solAmount, setSolAmount] = useState('0')
  const [debouncedLamports, setDebouncedLamports] = useState<string | null>(null)
  const [recipientAddress, setRecipientAddress] = useState('')
  const [debouncedRecipient, setDebouncedRecipient] = useState('')
  const [mintError, setMintError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [usedRequestIds, setUsedRequestIds] = useState<Set<string>>(() => new Set())
  const wallet = useMobileWallet()
  const { cluster } = useAppCluster()
  const router = useRouter()
  const { toast } = useToast()
  const solToken = useTokenInsight(SOL_MINT)
  const token = useTokenInsight(outputMint)
  const recipient = recipientAddress.trim()
  const recipientError = recipient
    ? !isValidSolanaAddress(recipient)
      ? 'Enter a valid Solana wallet address.'
      : recipient === wallet.account?.address
        ? 'Recipient must be different from the connected wallet.'
        : ''
    : ''
  const isValidMint = isValidSolanaAddress(outputMint)
  const quote = useQuery({
    enabled: Boolean(debouncedLamports) && isValidMint && !recipientError,
    queryFn: () =>
      fetchJupiterOrder({
        amount: debouncedLamports ?? '0',
        outputMint,
        receiver: debouncedRecipient || undefined,
        taker: wallet.account?.address,
      }),
    queryKey: ['jupiter-order', outputMint, debouncedLamports, debouncedRecipient, wallet.account?.address],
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

  const canTrade =
    Boolean(debouncedLamports) &&
    Boolean(wallet.account) &&
    cluster.id === 'solana:mainnet' &&
    toLamports(solAmount) === debouncedLamports &&
    recipient === debouncedRecipient &&
    !recipientError &&
    Boolean(quote.data?.transaction) &&
    !quote.isFetching &&
    !quote.isError &&
    !isSubmitting
  const quotePrice =
    quote.data && token.data?.decimals !== null && token.data?.decimals !== undefined
      ? formatTokenAmount(quote.data.outAmount, token.data.decimals)
      : '—'

  async function handleSwap() {
    if (!wallet.account || !quote.data?.transaction || cluster.id !== 'solana:mainnet' || isSubmitting) {
      return
    }
    setIsSubmitting(true)
    try {
      let order = quote.data
      if (usedRequestIds.has(order.requestId) || Date.now() - quote.dataUpdatedAt > 35_000) {
        const refreshedOrder = await quote.refetch()
        if (
          refreshedOrder.isError ||
          !refreshedOrder.data?.transaction ||
          usedRequestIds.has(refreshedOrder.data.requestId)
        ) {
          throw refreshedOrder.error ?? new Error('Jupiter did not return a fresh signable order.')
        }
        order = refreshedOrder.data
      }
      const signature = await submitSwap({
        order,
        wallet,
      })
      setUsedRequestIds((requestIds) => new Set(requestIds).add(order.requestId))
      toast.show({
        description: `Transaction: ${signature}`,
        label: 'Swap confirmed by Jupiter',
        placement: 'bottom',
        variant: 'success',
      })
    } catch {
      toast.show({
        description: 'The swap was not completed. Check your wallet activity before retrying.',
        label: 'Swap failed',
        placement: 'bottom',
        variant: 'danger',
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  function applyMint() {
    const nextMint = outputMint.trim()
    if (!isValidSolanaAddress(nextMint)) {
      setMintError('Enter a valid Solana mint address.')
      return
    }
    setMintError('')
  }

  return (
    <TerminalScreen>
      <DataPanel style={swapPanelStyle}>
        <Text style={{ color: '#AFC4E4', fontSize: 14, fontWeight: '500' }}>You pay</Text>
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 12, marginTop: 10 }}>
          <TextInput
            accessibilityLabel="Amount of SOL to swap"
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
            {wallet.account ? (
              <SolBalance address={wallet.account.address as Address} />
            ) : (
              <Text style={{ color: '#89A6D0', fontSize: 11 }}>Connect wallet to view balance</Text>
            )}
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
              setMintSelection({ routeMint, mint: value })
              setMintError('')
            }}
            onEndEditing={applyMint}
            placeholder="Paste output token mint"
            placeholderTextColor="#7890B5"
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
            value={outputMint}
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
      {quote.isLoading ? <LoadingState label="Finding the best Jupiter route…" /> : null}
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
          <View style={{ gap: 10, marginTop: 13 }}>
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
            {typeof quote.data.feeBps === 'number' ? (
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ color: colors.muted, fontSize: 11 }}>Platform fee</Text>
                <Text style={{ color: colors.foreground, fontSize: 11, fontWeight: '700' }}>
                  {(quote.data.feeBps / 100).toFixed(2)}%
                </Text>
              </View>
            ) : null}
          </View>
        </DataPanel>
      ) : null}

      {cluster.id !== 'solana:mainnet' ? (
        <DataPanel style={{ borderColor: '#705C2F' }}>
          <Text style={{ color: colors.accent, fontSize: 11, fontWeight: '800' }}>MAINNET WALLET REQUIRED</Text>
          <Text style={{ color: colors.muted, fontSize: 11, lineHeight: 17, marginTop: 6 }}>
            Jupiter swaps use Solana mainnet. Set up a mainnet RPC and select Mainnet in the existing cluster settings
            before signing.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/settings/cluster')}
            style={({ pressed }) => [
              {
                alignItems: 'center',
                alignSelf: 'flex-start',
                justifyContent: 'center',
                minHeight: 44,
                paddingHorizontal: 8,
              },
              pressed && styles.pressed,
            ]}
          >
            <Text style={{ color: colors.accent, fontSize: 11, fontWeight: '700' }}>Open cluster settings</Text>
          </Pressable>
        </DataPanel>
      ) : null}

      <Pressable
        accessibilityRole="button"
        disabled={!canTrade}
        onPress={() => void handleSwap()}
        style={({ pressed }) => [
          {
            alignItems: 'center',
            backgroundColor: canTrade ? '#AFC4E4' : '#101B2D',
            borderColor: canTrade ? '#AFC4E4' : '#17243A',
            borderRadius: 20,
            borderWidth: 1,
            flexDirection: 'row',
            gap: 8,
            justifyContent: 'center',
            minHeight: 62,
          },
          pressed && styles.pressed,
        ]}
      >
        <Ionicons color={canTrade ? '#0A1322' : '#89A6D0'} name="flash-outline" size={18} />
        <Text style={{ color: canTrade ? '#0A1322' : '#89A6D0', fontSize: 15, fontWeight: '700' }}>
          {isSubmitting
            ? 'Waiting for wallet…'
            : !toLamports(solAmount)
              ? 'Enter an amount'
              : !wallet.account
                ? 'Connect wallet to swap'
                : cluster.id !== 'solana:mainnet'
                  ? 'Select mainnet to swap'
                  : recipientError
                    ? 'Check recipient address'
                    : quote.isFetching
                      ? 'Getting a quote…'
                      : quote.data
                        ? 'Review and swap'
                        : 'Waiting for quote'}
        </Text>
      </Pressable>
      {!wallet.account ? (
        <Text style={{ color: '#89A6D0', fontSize: 11, lineHeight: 17, textAlign: 'center' }}>
          {Platform.OS === 'web'
            ? 'Live quotes work here. Approving and executing a swap requires the Android app and a connected mobile wallet.'
            : 'Connect a mobile wallet from the top bar to review and approve this swap.'}
        </Text>
      ) : null}
    </TerminalScreen>
  )
}
