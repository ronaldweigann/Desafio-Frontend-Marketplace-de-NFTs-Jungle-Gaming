import { queryOptions } from '@tanstack/react-query'
import { api } from './client'
import { getToken, setToken } from '@/lib/session'
import type { AuthResponse, User } from '@/types/api'

export const sessionQuery = queryOptions({
  queryKey: ['session'],
  queryFn: async (): Promise<User | null> => {
    if (!getToken()) return null
    try {
      const { data } = await api.get<User>('/auth/me')
      return data
    } catch {
      return null
    }
  },
  staleTime: Infinity,
})

export async function login(input: { email: string; password: string }): Promise<AuthResponse> {
  return (await api.post<AuthResponse>('/auth/login', input)).data
}

export async function register(input: { name: string; email: string; password: string }): Promise<AuthResponse> {
  return (await api.post<AuthResponse>('/auth/register', input)).data
}

export async function logout(): Promise<void> {
  try {
    await api.post('/auth/logout')
  } finally {
    setToken(null)
  }
}