import { meta } from './workspace'
import { createInitialState, type WallState } from '../domain/wallHandoff'

const key = meta.slug + ':wall-handoff:v1'

function isWallState(data: unknown): data is WallState {
  if (!data || typeof data !== 'object') return false
  const value = data as Partial<WallState>
  return value.version === 1
    && !!value.windows && typeof value.windows === 'object'
    && !!value.session && Array.isArray(value.events)
    && Array.isArray(value.reports)
    && Array.isArray(value.pages)
}

export function readWallState(): WallState | undefined {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? 'null') as unknown
    if (!isWallState(data)) return undefined
    // 与出厂预设合并，保证新增字段/预设书页在旧存档中仍可用
    const seed = createInitialState()
    return {
      ...seed,
      ...data,
      wall: { ...seed.wall, ...data.wall },
      overlapBand: { ...seed.overlapBand, ...data.overlapBand },
      machines: { ...seed.machines, ...data.machines },
      windows: { ...seed.windows, ...data.windows },
      session: { ...seed.session, ...data.session, acks: { ...seed.session.acks, ...data.session.acks } },
    }
  } catch {
    return undefined
  }
}

export function writeWallState(state: WallState): string {
  try {
    localStorage.setItem(key, JSON.stringify(state))
    return ''
  } catch {
    return '双窗换手记录无法写入浏览器存储，请导出记录后重试。'
  }
}

export function clearWallState() {
  try { localStorage.removeItem(key) } catch { /* 忽略存储不可用 */ }
}
