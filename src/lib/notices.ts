import { useSyncExternalStore } from 'react'

export interface Notice {
  id: number
  message: string
}

let notices: Notice[] = []
let nextId = 1
const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((listener) => listener())
}

export function pushNotice(message: string) {
  notices = [...notices, { id: nextId++, message }].slice(-3)
  emit()
}

export function dismissNotice(id: number) {
  notices = notices.filter((notice) => notice.id !== id)
  emit()
}

export function useNotices(): Notice[] {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => notices,
  )
}