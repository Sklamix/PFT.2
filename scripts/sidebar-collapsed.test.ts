import test from 'node:test'
import assert from 'node:assert/strict'

test('sidebar collapsed state toggles and persists to sessionStorage', async () => {
  const store = new Map<string, string>()
  Object.defineProperty(globalThis, 'window', {
    value: {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => void store.set(key, value),
      },
    },
    configurable: true,
  })
  const { useSidebarCollapsed } = await import('../lib/stores/useSidebarCollapsed')
  assert.equal(useSidebarCollapsed.getState().collapsed, false)
  useSidebarCollapsed.getState().toggle()
  assert.equal(useSidebarCollapsed.getState().collapsed, true)
  assert.equal(store.get('pft.sidebar.collapsed'), '1')
  useSidebarCollapsed.getState().toggle()
  assert.equal(store.get('pft.sidebar.collapsed'), '0')
})
