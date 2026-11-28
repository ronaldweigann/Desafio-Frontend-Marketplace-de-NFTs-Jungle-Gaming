import { Link } from '@tanstack/react-router'
import { formatEth, parseEth } from '@/lib/eth'
import type { Nft } from '@/types/api'

export function NftCard({ nft }: { nft: Nft }) {
  return (
    <article>
      <Link to="/nfts/$id" params={{ id: nft.id }} className="block">
        <div className="relative rounded-sm bg-surface p-1">
          <img
            src={`${nft.imageBase}-400.webp`}
            srcSet={`${nft.imageBase}-400.webp 400w, ${nft.imageBase}-800.webp 800w`}
            sizes="(min-width: 1024px) 257px, 50vw"
            width={257}
            height={257}
            loading="lazy"
            alt=""
            className="aspect-square w-full rounded-xl object-cover"
          />
          {nft.rarity === 'Raro' && (
            <span className="absolute top-1 left-1 bg-primary px-2 py-0.5 text-xs font-bold text-background">
              RARO
            </span>
          )}
        </div>
        <h3 className="mt-2 text-sm">
          {nft.name} #{nft.tokenId}
        </h3>
      </Link>
      <p className="font-bold text-highlight">
        {formatEth(parseEth(nft.price))} ETH
        {nft.oldPrice && (
          <span className="ml-2 font-normal text-sand-dark line-through">
            {formatEth(parseEth(nft.oldPrice))} ETH
          </span>
        )}
      </p>
    </article>
  )
}