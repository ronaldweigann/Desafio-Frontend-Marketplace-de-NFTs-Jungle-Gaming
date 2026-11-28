import { useSyncExternalStore } from 'react'

export type AuthMode = 'login' | 'register'
interface State {
  open: boolean
  mode: AuthMode
  notice?: string
}

let state: State = { open: false, mode: 'login' }
const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((listener) => listener())
}

export function openAuthDialog(mode: AuthMode = 'login', notice?: string) {
  state = { open: true, mode, notice }
  emit()
}
export function closeAuthDialog() {
  state = { ...state, open: false }
  emit()
}
export function setAuthMode(mode: AuthMode) {
  state = { ...state, mode, notice: undefined }
  emit()
}
export function useAuthDialog(): State {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => state,
  )
}