import Ionicons from '@expo/vector-icons/Ionicons'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useToast } from 'heroui-native/toast'
import type { PropsWithChildren, ReactElement, ReactNode } from 'react'
import { Alert, Linking, Pressable, ScrollView, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { useGetPrimarySkrDomain } from '@/features/wallet/data-access/use-get-primary-skr-domain'
import { useHasSeekerGenesisToken } from '@/features/wallet/data-access/use-has-seeker-genesis-token'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'
import { ellipsify } from '@/features/wallet/util/ellipsify'

import { colors, styles } from './terminal-visuals'

export function TerminalScreen({ children, refreshControl }: PropsWithChildren<{ refreshControl?: ReactElement }>) {
  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <TerminalWalletHeader />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        refreshControl={refreshControl}
        showsVerticalScrollIndicator={false}
      >
        {children}
        <GeckoTerminalAttribution />
      </ScrollView>
    </SafeAreaView>
  )
}

export function TerminalWalletHeader() {
  const wallet = useMobileWallet()
  const { account } = wallet
  const { toast } = useToast()
  const skrDomain = useGetPrimarySkrDomain(account?.address)
  const seekerVerified = useHasSeekerGenesisToken(account?.address)

  async function disconnect() {
    try {
      await wallet.disconnect()
    } catch {
      toast.show({
        description: 'Wallet disconnect did not complete. Please try again.',
        label: 'Could not disconnect wallet',
        placement: 'bottom',
        variant: 'danger',
      })
    }
  }

  return (
    <View style={styles.topBar}>
      <View style={styles.brandLockup}>
        <View style={styles.brandMark}>
          <Text style={styles.brandMarkText}>PEG</Text>
        </View>
        <View>
          <Text style={styles.brandName}>PEG</Text>
          <Text style={styles.brandCaption}>SEEKER TERMINAL · SOLANA MARKET INTELLIGENCE</Text>
        </View>
      </View>
      {account ? (
        <Pressable
          accessibilityLabel="Disconnect connected wallet"
          accessibilityRole="button"
          onPress={() => void disconnect()}
          style={({ pressed }) => [styles.walletChip, pressed && styles.pressed]}
        >
          <View style={styles.walletIndicator} />
          <View style={styles.walletLabels}>
            <Text numberOfLines={1} style={styles.walletName}>
              {skrDomain.data ?? account.label ?? 'Wallet connected'}
            </Text>
            <Text style={styles.walletAddress}>{ellipsify(account.address, 4)}</Text>
          </View>
          {seekerVerified.data ? <Text style={styles.verifiedTag}>SEEKER</Text> : null}
          <Ionicons color={colors.muted} name="chevron-down" size={14} />
        </Pressable>
      ) : (
        <View style={styles.connectButton}>
          <WalletUiConnectButton connect={wallet.connect} size="sm">
            Connect
          </WalletUiConnectButton>
        </View>
      )}
    </View>
  )
}

export function GeckoTerminalAttribution() {
  return (
    <Pressable
      accessibilityHint="Opens geckoterminal.com"
      accessibilityRole="link"
      onPress={() => {
        void Linking.openURL('https://www.geckoterminal.com').catch(() => {
          Alert.alert('Unable to open GeckoTerminal', 'Check that your device has a browser available.')
        })
      }}
      style={({ pressed }) => [styles.attribution, pressed && styles.pressed]}
    >
      <Ionicons color={colors.accent} name="stats-chart-outline" size={14} />
      <Text style={styles.attributionText}>Market &amp; onchain data powered by GeckoTerminal</Text>
      <Ionicons color={colors.muted} name="open-outline" size={12} />
    </Pressable>
  )
}

export function ScreenEyebrow({ children }: PropsWithChildren) {
  return <Text style={styles.eyebrow}>{children}</Text>
}

export function ScreenHeading({ subtitle, title }: { title: string; subtitle: string }) {
  return (
    <View style={styles.headingBlock}>
      <Text style={styles.heading}>{title}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>
    </View>
  )
}

export function SectionHeading({ action, title }: { title: string; action?: ReactNode }) {
  return (
    <View style={styles.sectionHeading}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {action}
    </View>
  )
}

export function DataPanel({ children, style }: PropsWithChildren<{ style?: object }>) {
  return <View style={[styles.panel, style]}>{children}</View>
}

export function LoadingState({ label }: { label: string }) {
  return (
    <View style={styles.stateBlock}>
      <Ionicons color={colors.accent} name="sync-outline" size={20} />
      <Text style={styles.stateText}>{label}</Text>
    </View>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <View style={styles.errorBlock}>
      <Text style={styles.errorTitle}>DATA FEED UNAVAILABLE</Text>
      <Text style={styles.errorMessage}>{message}</Text>
      <Pressable
        accessibilityRole="button"
        onPress={onRetry}
        style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}
      >
        <Text style={styles.secondaryButtonText}>Retry</Text>
      </Pressable>
    </View>
  )
}
