const KEY = 'kurio:checkout-key'

export function getCheckoutKey(): string {
  try {
    let key = localStorage.getItem(KEY)
    if (!key) {
      key = crypto.randomUUID()
      localStorage.setItem(KEY, key)
    }
    return key
  } catch {
    return crypto.randomUUID()
  }
}

export function clearCheckoutKey(): void {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // sem armazenamento: nada a limpar
  }
}