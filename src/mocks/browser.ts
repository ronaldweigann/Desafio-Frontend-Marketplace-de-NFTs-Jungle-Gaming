import { setupWorker } from 'msw/browser'
import { handlers } from './handlers'
import { resetDb } from './db'
import { initScenarioFromUrl } from './scenarios'

const worker = setupWorker(...handlers)

export async function startMocking(): Promise<void> {
  if (new URLSearchParams(window.location.search).get('reset') === '1') resetDb()
  initScenarioFromUrl()
  await worker.start({ onUnhandledRequest: 'bypass' })
}