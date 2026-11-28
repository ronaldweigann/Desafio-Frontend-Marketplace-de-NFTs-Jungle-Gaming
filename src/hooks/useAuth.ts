import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/client'
import { login, logout, register, sessionQuery } from '@/api/auth'
import { setToken } from '@/lib/session'
import type { AuthResponse } from '@/types/api'

export function useAuth() {
  const queryClient = useQueryClient()
  const { data: user } = useQuery(sessionQuery)

  async function onAuthenticated(result: AuthResponse) {
    setToken(result.token)
    try {
      await api.post('/cart/merge')
    } catch {
      // o carrinho de visitante permanece
    }
    queryClient.clear()
    queryClient.setQueryData(sessionQuery.queryKey, result.user)
  }

  return {
    user: user ?? null,
    loginMutation: useMutation({ mutationFn: login, onSuccess: onAuthenticated }),
    registerMutation: useMutation({ mutationFn: register, onSuccess: onAuthenticated }),
    logoutMutation: useMutation({
      mutationFn: logout,
      onSuccess: () => {
        queryClient.clear()
        queryClient.setQueryData(sessionQuery.queryKey, null)
      },
    }),
  }
}