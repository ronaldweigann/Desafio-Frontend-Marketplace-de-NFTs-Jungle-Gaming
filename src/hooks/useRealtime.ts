import { useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { Socket } from 'socket.io-client'
import { sessionQuery } from '@/api/auth'
import { getToken } from '@/lib/session'
import { applyNftUpdated, reconcileAll } from '@/realtime/handlers'
import { createSocket } from '@/realtime/socket'
import type { NftUpdatedEvent } from '@/types/realtime'

const MAX_SEEN = 200

export function useRealtime() {
  const queryClient = useQueryClient()
  const { data: user } = useQuery(sessionQuery)
  const userId = user?.id ?? null

  useEffect(() => {
    let cancelled = false
    let socket: Socket | null = null
    const seen = new Set<string>()
    const versions = new Map<string, number>()
    let connectedBefore = false

    void createSocket().then((created) => {
      // Se o efeito já foi descartado (troca de usuário ou modo StrictMode), não conecta.
      if (cancelled) return
      socket = created

      created.on('connect', () => {
        console.info('[socket] conectado', created.id) // diagnóstico: pode apagar depois
        const token = getToken()
        if (token) created.emit('session.identify', { token })
        if (connectedBefore) reconcileAll(queryClient)
        connectedBefore = true
      })

      created.on('connect_error', (error) => {
        console.warn('[socket] erro de conexão:', error.message) // diagnóstico: pode apagar depois
      })

      created.on('nft.updated', (event: NftUpdatedEvent) => {
        console.info('[socket] nft.updated recebido', event.version) // diagnóstico: pode apagar depois
        if (seen.has(event.id)) return // evento duplicado
        seen.add(event.id)
        if (seen.size > MAX_SEEN) {
          const oldest = seen.values().next().value
          if (oldest !== undefined) seen.delete(oldest)
        }
        applyNftUpdated(queryClient, event, versions)
      })

      created.connect()
    })

    return () => {
      cancelled = true
      socket?.off()
      socket?.disconnect()
    }
  }, [queryClient, userId])
}