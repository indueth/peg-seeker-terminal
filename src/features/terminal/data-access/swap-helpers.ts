export function toLamports(value: string): string | null {
  const match = /^(\d+)(?:\.(\d{0,9}))?$/.exec(value.trim())
  if (!match) {
    return null
  }
  const whole = BigInt(match[1]) * 1_000_000_000n
  const fraction = BigInt((match[2] ?? '').padEnd(9, '0') || '0')
  const amount = whole + fraction
  return amount > 0n ? amount.toString() : null
}

export function isValidSolanaAddress(value: string): boolean {
  return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(value)
}

export function formatTokenAmount(rawAmount: string, decimals: number | null): string {
  if (!/^\d+$/.test(rawAmount)) {
    return '—'
  }
  const precision = Math.min(Math.max(decimals ?? 9, 0), 18)
  const amount = BigInt(rawAmount)
  const scale = 10n ** BigInt(precision)
  const whole = amount / scale
  const fraction = (amount % scale).toString().padStart(precision, '0').slice(0, 6).replace(/0+$/, '')
  return fraction ? `${whole.toLocaleString()}.${fraction}` : whole.toLocaleString()
}

export function quoteErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message
  }
  return 'Unable to load a Jupiter quote. Check the token address and amount, then try again.'
}
