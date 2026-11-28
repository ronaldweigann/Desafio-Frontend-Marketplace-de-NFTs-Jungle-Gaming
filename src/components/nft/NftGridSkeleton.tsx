import { Skeleton } from '@/components/ui/skeleton'

export function NftGridSkeleton() {
  return (
    <>
      {Array.from({ length: 9 }, (_, i) => (
        <div key={i}>
          <Skeleton className="aspect-square w-full" />
          <Skeleton className="mt-2 h-4 w-3/4" />
          <Skeleton className="mt-1 h-5 w-1/3" />
        </div>
      ))}
    </>
  )
}