import { COLLECTIONS, NETWORKS } from '@/types/api'
import type { Edition, Nft } from '@/types/api'

type Base = 'glasses' | 'bucket-hat' | 'blazer' | 'headphones'
interface Seed {
  name: string
  tokenId: string
  base: Base
  price: string
  oldPrice?: string
  rarity?: 'Raro'
}

const seeds: Seed[] = [
  { name: 'Emerald Ape', tokenId: '042', base: 'glasses', price: '1.19' },
  { name: 'Sage Nomad', tokenId: '009', base: 'bucket-hat', price: '1.69' },
  { name: 'Neon Vessel', tokenId: '552', base: 'blazer', price: '1.99', oldPrice: '2.29', rarity: 'Raro' },
  { name: 'Cosmic Bloom', tokenId: '118', base: 'bucket-hat', price: '1.29' },
  { name: 'Violet Nomad', tokenId: '314', base: 'bucket-hat', price: '1.39' },
  { name: 'Ivory Baron', tokenId: '088', base: 'blazer', price: '1.79' },
  { name: 'Golden Beat', tokenId: '207', base: 'headphones', price: '0.99' },
  { name: 'Golden Frequency', tokenId: '071', base: 'headphones', price: '0.59' },
  { name: 'Golden Signal', tokenId: '160', base: 'headphones', price: '0.39' },
]

const adjectives = ['Amber', 'Onyx', 'Jade', 'Copper', 'Silver', 'Crimson', 'Azure', 'Obsidian', 'Solar', 'Lunar', 'Mystic', 'Rustic', 'Velvet', 'Cobalt', 'Ivory']
const nouns = ['Sage', 'Echo', 'Pilot', 'Muse', 'Drift', 'Oracle', 'Relic', 'Spark', 'Totem', 'Cipher', 'Ember', 'Haven', 'Prism', 'Quill', 'Vista']
const bases: Base[] = ['glasses', 'bucket-hat', 'blazer', 'headphones']

function priceFromCents(cents: number): string {
  return `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, '0')}`
}

const extras: Seed[] = Array.from({ length: 21 }, (_, i) => ({
  name: `${adjectives[i % adjectives.length]} ${nouns[(i * 4 + 3) % nouns.length]}`,
  tokenId: String(100 + i * 37).padStart(3, '0'),
  base: bases[i % bases.length],
  price: priceFromCents(25 + i * 41),
  rarity: i % 7 === 0 ? ('Raro' as const) : undefined,
}))

function editionsFor(index: number): Edition[] {
  const base = 3 + (index % 7) * 5
  if (index % 3 === 1) {
    return [{ id: '1-1', label: '1/1', stock: 1 }]
  }
  if (index % 3 === 2) {
    return [
      { id: '1-10', label: '1/10', stock: 3 + (index % 4) },
      { id: 'aberta', label: 'Aberta', stock: base },
    ]
  }
  // A edição 1/10 esgotada serve para testar o cenário "edição indisponível".
  return [
    { id: '1-10', label: '1/10', stock: 0 },
    { id: '1-50', label: '1/50', stock: base },
    { id: 'aberta', label: 'Aberta', stock: base + 5 },
  ]
}

export const nftFixtures: Nft[] = [...seeds, ...extras].map((seed, index) => {
  const collection = COLLECTIONS[index % COLLECTIONS.length]
  const network = NETWORKS[index % NETWORKS.length]
  const editions = editionsFor(index)
  return {
    id: `nft-${seed.tokenId}`,
    tokenId: seed.tokenId,
    name: seed.name,
    imageBase: `/images/nfts/${seed.base}-ape`,
    price: seed.price,
    oldPrice: seed.oldPrice,
    collection,
    network,
    rarity: seed.rarity ?? 'Comum',
    stock: editions.reduce((sum, edition) => sum + edition.stock, 0),
    editions,
    version: 1,
    createdAt: new Date(Date.UTC(2026, 8, 1) - index * 86_400_000).toISOString(),
    gallery: [seed.base, ...bases.filter((b) => b !== seed.base)].map((b) => `/images/nfts/${b}-ape`),
    description: `${seed.name} #${seed.tokenId} é uma obra digital da coleção ${collection}, registrada na rede ${network}, com procedência verificada.`,
  }
})