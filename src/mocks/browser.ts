import { setupWorker } from 'msw/browser'
import { handlers } from './handlers'
import { initScenarioFromUrl } from './scenarios'

const worker = setupWorker(...handlers)

export async function startMocking(): Promise<void> {
  initScenarioFromUrl()
  await worker.start({ onUnhandledRequest: 'bypass' })
}