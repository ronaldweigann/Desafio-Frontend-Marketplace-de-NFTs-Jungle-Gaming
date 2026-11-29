export const SCENARIOS = [
  'normal',
  'empty',
  'error',
  'slow',
  'expired',
  'wallet-declined',
  'payment-declined',
  'order-timeout',
] as const
export type Scenario = (typeof SCENARIOS)[number]

const KEY = 'kurio:scenario'

function isScenario(value: unknown): value is Scenario {
  return SCENARIOS.some((s) => s === value)
}

export function getScenario(): Scenario {
  try {
    const stored = localStorage.getItem(KEY)
    return isScenario(stored) ? stored : 'normal'
  } catch {
    return 'normal'
  }
}

export function setScenario(scenario: Scenario): void {
  try {
    localStorage.setItem(KEY, scenario)
  } catch {
    // armazenamento indisponível
  }
}

export function initScenarioFromUrl(): void {
  const fromUrl = new URLSearchParams(window.location.search).get('scenario')
  if (isScenario(fromUrl)) setScenario(fromUrl)
}