import { isAxiosError } from 'axios'

function field(error: unknown, key: 'message' | 'field'): string | undefined {
  if (!isAxiosError(error)) return undefined
  const data: unknown = error.response?.data
  if (typeof data === 'object' && data !== null && key in data) {
    const value = (data as Record<string, unknown>)[key]
    return typeof value === 'string' ? value : undefined
  }
  return undefined
}

export function getErrorMessage(error: unknown, fallback = 'Algo deu errado. Tente novamente.'): string {
  const message = field(error, 'message')
  if (message) return message
  if (isAxiosError(error) && !error.response) return 'Sem conexão com o servidor.'
  return fallback
}

export function getErrorField(error: unknown): string | undefined {
  return field(error, 'field')
}

export function getErrorStatus(error: unknown): number | undefined {
  return isAxiosError(error) ? error.response?.status : undefined
}