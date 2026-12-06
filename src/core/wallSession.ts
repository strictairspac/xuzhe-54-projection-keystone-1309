import {
  advanceBeat,
  createInitialState,
  injectLateReport,
  interruptWindow,
  reopenWindow,
  resetAll,
  resetSession,
  selectOrder,
  startHandoff,
  turnPage,
  type HandoffOrder,
  type WallState,
  type WindowId,
} from '../domain/wallHandoff'
import { readWallState, writeWallState } from './wallStorage'

export function createWallSession() {
  let current: WallState = readWallState() ?? createInitialState()
  const observers = new Set<() => void>()
  let storageError = ''

  function commit(next: WallState) {
    const error = writeWallState(next)
    storageError = error
    current = next
    for (const refresh of observers) refresh()
    return error
  }

  function mutate(recipe: (state: WallState) => WallState) {
    return commit(recipe(current))
  }

  return {
    state: () => current,
    storageError: () => storageError,
    subscribe(refresh: () => void) {
      observers.add(refresh)
      return () => { observers.delete(refresh) }
    },
    start(order?: HandoffOrder) { return mutate(state => startHandoff(state, order)) },
    advance() { return mutate(state => advanceBeat(state)) },
    interrupt(id: WindowId) { return mutate(state => interruptWindow(state, id)) },
    reopen(id: WindowId) { return mutate(state => reopenWindow(state, id)) },
    turnPage(pageId: string) { return mutate(state => turnPage(state, pageId)) },
    selectOrder(order: HandoffOrder) { return mutate(state => selectOrder(state, order)) },
    resetSession() { return mutate(state => resetSession(state)) },
    injectLate() { return mutate(state => injectLateReport(state)) },
    resetAll() { return commit(resetAll()) },
  }
}

export const wallSession = createWallSession()
