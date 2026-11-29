import { X } from 'lucide-react'
import { dismissNotice, useNotices } from '@/lib/notices'

export function LiveNotices() {
  const notices = useNotices()
  return (
    <div role="status" aria-live="polite" className="fixed right-4 bottom-4 z-50 flex max-w-sm flex-col gap-2">
      {notices.map((notice) => (
        <div key={notice.id} className="flex items-start gap-3 rounded-sm border border-primary bg-surface p-3 text-sm">
          <p className="flex-1">{notice.message}</p>
          <button
            type="button"
            aria-label="Dispensar aviso"
            onClick={() => dismissNotice(notice.id)}
            className="cursor-pointer text-highlight"
          >
            <X className="size-4" />
          </button>
        </div>
      ))}
    </div>
  )
}
