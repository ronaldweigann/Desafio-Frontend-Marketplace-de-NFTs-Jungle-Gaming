import type { Socket } from 'socket.io-client'

// O socket.io-client é carregado só aqui, depois de o MSW iniciar. Se ele fosse importado
// no topo do app, guardaria o WebSocket original do navegador e o MSW não conseguiria
// interceptar a conexão.
// Só WebSocket: o mock não simula o transporte por long-polling HTTP.
export async function createSocket(): Promise<Socket> {
  const { io } = await import('socket.io-client')
  return io(window.location.origin, {
    path: '/socket.io/',
    transports: ['websocket'],
    autoConnect: false,
    reconnectionDelay: 500,
    reconnectionDelayMax: 2000,
  })
}