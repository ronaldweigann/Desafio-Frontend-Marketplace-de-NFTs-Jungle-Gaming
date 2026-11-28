import { cn } from '@/lib/utils'

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'animate-shimmer rounded-sm bg-[linear-gradient(90deg,var(--color-surface)_25%,var(--color-surface-brown)_50%,var(--color-surface)_75%)] bg-size-[200%_100%] motion-reduce:animate-none',
        className,
      )}
    />
  )
}