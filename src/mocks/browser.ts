import { setupWorker } from 'msw/browser'
import { handlers } from './handlers'
import { resetDb } from './db'
import { disconnectAll, replayLastEvent, sendStaleEvent, updateNft } from './realtime'
import { initScenarioFromUrl } from './scenarios'

const worker = setupWorker(...handlers)

export async function startMocking(): Promise<void> {
  if (new URLSearchParams(window.location.search).get('reset') === '1') resetDb()
  initScenarioFromUrl()
  await worker.start({ onUnhandledRequest: 'bypass' })
  // Controles da camada de mocks, usados na demonstração e nos testes.
  Object.assign(window, { kurioMocks: { updateNft, replayLastEvent, sendStaleEvent, disconnectAll } })
}