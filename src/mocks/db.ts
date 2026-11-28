import { nftFixtures } from './fixtures/nfts'

export const db = {
  nfts: nftFixtures.map((nft) => ({ ...nft })),
}