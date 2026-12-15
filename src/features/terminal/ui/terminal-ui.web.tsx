import Ionicons from '@expo/vector-icons/Ionicons'
import type { PropsWithChildren, ReactElement, ReactNode } from 'react'
import { Linking, Pressable, ScrollView, Text, View } from 'react-native'

import { colors, styles } from './terminal-visuals'

export function TerminalScreen({ children, refreshControl }: PropsWithChildren<{ refreshControl?: ReactElement }>) {
  return (
    <View style={[styles.screen, { paddingTop: 40 }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={refreshControl}
        showsVerticalScrollIndicator={false}
      >
        {children}
        <GeckoTerminalAttribution />
      </ScrollView>
    </View>
  )
}

export function GeckoTerminalAttribution() {
  return (
    <Pressable
      accessibilityHint="Opens geckoterminal.com"
      accessibilityRole="link"
      onPress={() => void Linking.openURL('https://www.geckoterminal.com')}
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
