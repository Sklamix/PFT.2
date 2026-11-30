import assert from 'node:assert/strict'
import test from 'node:test'
import { useTerminalBook } from '@/lib/stores/useTerminalBook'

type FetchMock = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>

const originalFetch = globalThis.fetch
let calls: Array<{ url: string; body: unknown }> = []

function mockFetch() {
  calls = []
  globalThis.fetch = (async (input, init) => {
    calls.push({ url: String(input), body: init?.body ? JSON.parse(String(init.body)) : null })
    return { ok: false, status: 500, json: async () => ({ error: 'mocked' }) } as unknown as Response
  }) as FetchMock
}

function seed(draft: { stopLoss: string; takeProfit: string }) {
  useTerminalBook.setState({
    accountId: 'acc-1',
    positions: [
      {
        id: 'p1',
        symbol: 'EURUSD',
        side: 'BUY',
        sizeLots: 0.1,
        entryPrice: 1.08,
        currentPrice: 1.09,
        stopLoss: 1.07,
        takeProfit: 1.1,
        openedAt: new Date(),
        floatingPnl: 0,
      },
    ] as never,
    selectedPositionId: 'p1',
    editingPositionId: 'p1',
    editDraft: draft,
    protectionDraft: { positionId: 'p1', ...draft },
  } as never)
}

test.afterEach(() => {
  globalThis.fetch = originalFetch
})

test('changed draft commits exactly one protection PATCH and clears the edit', async () => {
  mockFetch()
  seed({ stopLoss: '1.075', takeProfit: '1.1' })
  await useTerminalBook.getState().endProtectionEdit({ commit: true })
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, '/api/trading/protection')
  assert.equal(useTerminalBook.getState().editingPositionId, null)
  assert.equal(useTerminalBook.getState().protectionDraft, null)
})

test('unchanged draft sends no PATCH', async () => {
  mockFetch()
  seed({ stopLoss: '1.07', takeProfit: '1.1' })
  await useTerminalBook.getState().endProtectionEdit({ commit: true })
  assert.equal(calls.length, 0)
  assert.equal(useTerminalBook.getState().editingPositionId, null)
})

test('invalid draft keeps the edit state and sends no PATCH', async () => {
  mockFetch()
  seed({ stopLoss: 'abc', takeProfit: '' })
  await useTerminalBook.getState().endProtectionEdit({ commit: true })
  assert.equal(calls.length, 0)
  assert.equal(useTerminalBook.getState().editingPositionId, 'p1')
  assert.equal(useTerminalBook.getState().editDraft?.stopLoss, 'abc')
  assert.match(useTerminalBook.getState().notice?.message ?? '', /positive prices/)
})

test('one active element: begin edit selects the same row', () => {
  mockFetch()
  useTerminalBook.setState({ positions: [] as never, editingPositionId: null, selectedPositionId: null })
  seed({ stopLoss: '1.07', takeProfit: '1.1' })
  useTerminalBook.setState({ editingPositionId: null, selectedPositionId: null })
  useTerminalBook.getState().beginProtectionEdit('p1')
  const state = useTerminalBook.getState()
  assert.equal(state.selectedPositionId, 'p1')
  assert.equal(state.editingPositionId, 'p1')
  assert.deepEqual(state.editDraft, { stopLoss: '1.07', takeProfit: '1.1' })
})
