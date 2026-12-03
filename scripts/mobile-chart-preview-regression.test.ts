import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), 'utf8')

test('symbol sheet is keyboard-safe, scrollable and closable', () => {
  const source = read('components/mobile/MobileSymbolPicker.tsx')
  const css = read('components/mobile/mobile-design.css')

  assert.match(source, /initialFocus=\{closeRef\}/)
  assert.match(source, /aria-label=\{MOBILE_COPY\.chart\.close\}/)
  assert.match(source, /useSyncExternalStore\(subscribeViewport, viewportSnapshot/)
  assert.match(source, /Math\.round\(viewportHeight \* 0\.7\)/)
  assert.match(source, /className="m-sheet-scroll/)
  assert.match(source, /event\.key === 'Enter'/)
  assert.match(source, /window\.addEventListener\('popstate', onBack\)/)
  assert.match(css, /\.m-sheet-scroll \{[\s\S]*?touch-action: pan-y/)
})

test('leaving market/limit clears the whole order draft', () => {
  const store = read('lib/stores/useOrderTicketStore.ts')
  const mode = read('lib/mobile/useOrderMode.ts')
  const chart = read('components/mobile/ChartScreen.tsx')
  const chartComponent = read('components/terminal/TradingChart.tsx')

  assert.match(store, /clearDraft: \(\) => set\(\{[\s\S]*?limitPrice: ''[\s\S]*?takeProfit: ''[\s\S]*?orderType: 'market'/)
  const clearDraftBody = /clearDraft: \(\) => set\(\{([\s\S]*?)\}\),/.exec(store)?.[1] ?? ''
  assert.ok(clearDraftBody.length > 0)
  assert.doesNotMatch(clearDraftBody, /sizeLots:|side:|symbol:/)
  assert.match(store, /resetForSymbol: \(symbol\) => \{[\s\S]*?get\(\)\.clearDraft\(\)/)
  assert.doesNotMatch(store, /if \(get\(\)\.symbol === symbol\) return/)
  assert.match(mode, /reset: \(\) => \{[\s\S]*?clearDraft\(\)/)
  assert.match(mode, /setMode: \(mode\) => \{[\s\S]*?clearDraft\(\)/)
  assert.match(chart, /previewMode=\{mode\}/)
  assert.match(chartComponent, /previewMode\?: ChartPreviewMode/)
  assert.match(chartComponent, /if \(mode === 'none'\) return \[\]/)
  assert.match(chartComponent, /mode === 'market'[\s\S]*?level\.kind !== 'limit'/)
})

test('empty-plot clear runs only on a deliberate tap, never on pan/zoom', () => {
  const source = read('components/terminal/TradingChart.tsx')

  assert.doesNotMatch(source, /if \(onEmptyPlotPointerDown\) onEmptyPlotPointerDown\(\)[\s\S]*?void endProtectionEdit/)
  assert.match(source, /function finishEmptyPointer/)
  assert.match(source, /Date\.now\(\) - tap\.at <= 350/)
  assert.match(source, /Math\.abs\(event\.clientX - tap\.x\) > 6/)
  assert.match(source, /pointerCountRef\.current === 0/)
  assert.match(source, /onWheelCapture=\{\(\) => \{ emptyTapRef\.current = null \}\}/)
  assert.match(source, /onPointerCancelCapture=\{cancelEmptyPointer\}/)
  assert.match(source, /void endProtectionEdit\(\{ commit: true \}\)/)
})

test('dragging a preview level updates the store instead of pan/zoom', () => {
  const chart = read('components/terminal/TradingChart.tsx')
  const css = read('components/mobile/mobile-design.css')
  const orderSheet = read('components/mobile/OrderSheet.tsx')

  assert.match(chart, /m-chart-level-hit/)
  assert.match(chart, /compact \? 'm-chart-level-hit h-7' : 'h-3'/)
  assert.doesNotMatch(chart, /pointer-events-none absolute top-1\/2 flex/)
  assert.match(css, /height: 26px/)
  assert.match(chart, /useOrderTicketStore\.getState\(\)/)
  assert.match(chart, /useTradingStore\.getState\(\)/)
  assert.match(chart, /hapticImpact\('light'\)/)
  assert.doesNotMatch(chart, /commitLevel[\s\S]*?fetch\(/)
  const commitLevel = /async function commitLevel\(level: ChartLevel, price: number\) \{[\s\S]*?\n\s{2}\}/.exec(chart)?.[0] ?? ''
  assert.ok(commitLevel.length > 0)
  const draftBranch = commitLevel.split("setLevelNotice({ tone: 'ok', text: 'Updating…' })")[0] ?? ''
  assert.match(draftBranch, /level\.draftField/)
  assert.doesNotMatch(draftBranch, /modifyPending\(/)
  assert.doesNotMatch(draftBranch, /fetch\(/)
  assert.match(chart, /if \(!changed\) \{[\s\S]*?setDragPreview\(null\)[\s\S]*?return/)
  assert.match(orderSheet, /value=\{stopLoss\}/)
  assert.match(orderSheet, /value=\{takeProfit\}/)
  assert.match(orderSheet, /value=\{lotsText\}/)
  assert.doesNotMatch(orderSheet, /useState\('0\.10'\)/)
})

test('regression guards for clearDraft, resetForSymbol and empty-plot tap', () => {
  const store = read('lib/stores/useOrderTicketStore.ts')
  const chart = read('components/terminal/TradingChart.tsx')
  const clearDraftBody = /clearDraft: \(\) => set\(\{([\s\S]*?)\}\),/.exec(store)?.[1] ?? ''
  assert.match(store, /clearDraft: \(\) => set\(\{/)
  assert.ok(clearDraftBody.length > 0)
  assert.doesNotMatch(clearDraftBody, /sizeLots:|side:|symbol:/)
  assert.match(store, /resetForSymbol: \(symbol\) => \{[\s\S]*?get\(\)\.clearDraft\(\)/)
  assert.doesNotMatch(store, /if \(get\(\)\.symbol === symbol\) return/)
  assert.match(chart, /previewMode\?: ChartPreviewMode/)
  assert.match(chart, /if \(mode === 'none'\) return \[\]/)
  assert.match(chart, /function finishEmptyPointer/)
  assert.match(chart, /Date\.now\(\) - tap\.at <= 350/)
  assert.match(chart, /Math\.abs\(event\.clientX - tap\.x\) > 6/)
})


test('Package 5: buildChartLevels hides others when an entity is selected', () => {
  const source = read('components/terminal/TradingChart.tsx')
  assert.match(source, /selectedOrderId/)
  assert.match(source, /pending:/)
  assert.match(source, /position:/)
  assert.match(source, /\.filter\(/)
  assert.match(source, /\(selectedPositionId \|\| selectedOrderId\) \? \[\] : draftLevelsForMode/)
})

test('Package 5: pending is muted (gray + not draggable) without selection', () => {
  const source = read('components/terminal/TradingChart.tsx')
  assert.match(source, /orderMuted = selectedOrderId !== order\.id/)
  assert.match(source, /muted: orderMuted/)
  assert.match(source, /interactive: !orderMuted/)
  assert.match(source, /MUTED_LEVEL/)
  assert.match(source, /selectOrder\(level\.order\.id\)/)
})

test('Package 4.1/5.1 source checks (pending submit reset + selectOrder cleanup)', () => {
  const pending = read('lib/mobile/usePendingOrderSubmit.ts')
  assert.match(pending, /useOrderMode\.getState\(\)\.reset\(\)/)
  assert.match(pending, /selectPosition\(null\)/)
  assert.match(pending, /selectOrder\(null\)/)
  const store = read('lib/stores/useTerminalBook.ts')
  assert.match(store, /selectedOrderId/)
  assert.match(store, /selectOrder/)
})
