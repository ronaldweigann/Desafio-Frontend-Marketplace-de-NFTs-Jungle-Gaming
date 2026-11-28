const DECIMALS = 18
const SCALE = 10n ** 18n

export function parseEth(value: string): bigint {
  const match = /^(\d+)(?:\.(\d{1,18}))?$/.exec(value.trim())
  if (!match) throw new Error(`Valor em ETH inválido: "${value}"`)
  const [, whole, fraction = ''] = match
  return BigInt(whole) * SCALE + BigInt(fraction.padEnd(DECIMALS, '0'))
}

export function formatEth(wei: bigint, minDecimals = 2): string {
  const negative = wei < 0n
  const abs = negative ? -wei : wei
  const whole = abs / SCALE
  const fraction = (abs % SCALE).toString().padStart(DECIMALS, '0').replace(/0+$/, '')
  const padded = fraction.padEnd(minDecimals, '0')
  return `${negative ? '-' : ''}${whole}${padded ? `.${padded}` : ''}`
}

export function multiplyEth(unitPrice: bigint, quantity: number): bigint {
  return unitPrice * BigInt(quantity)
}