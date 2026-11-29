import { authHandlers } from './auth'
import { cartHandlers } from './cart'
import { checkoutHandlers } from './checkout'
import { nftHandlers } from './nfts'
import { realtimeHandlers } from '../realtime'

export const handlers = [
  ...nftHandlers,
  ...authHandlers,
  ...cartHandlers,
  ...checkoutHandlers,
  ...realtimeHandlers,
]