import { createRootRoute, Outlet } from '@tanstack/react-router'
import { AuthDialog } from '@/components/auth/AuthDialog'
import { Header } from '@/components/layout/Header'
import { LiveNotices } from '@/components/layout/LiveNotices'
import { useRealtime } from '@/hooks/useRealtime'

export const Route = createRootRoute({
  component: RootLayout,
})

function RootLayout() {
  useRealtime()
  return (
    <>
      <Header />
      <main>
        <Outlet />
      </main>
      <AuthDialog />
      <LiveNotices />
    </>
  )
}