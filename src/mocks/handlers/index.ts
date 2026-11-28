import { authHandlers } from './auth'
import { cartHandlers } from './cart'
import { nftHandlers } from './nfts'

export const handlers = [...nftHandlers, ...authHandlers, ...cartHandlers]