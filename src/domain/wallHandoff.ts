/**
 * 双放映窗口拼墙 · 书名换手协议（纯领域模型）
 *
 * 场景：试校页面用左机（L）、右机（R）两个放映窗口按各自实测四角分画，
 * 两窗画面在墙面上压出一条重叠带，书名压在重叠带上。
 * 旧分工：书名由左窗出字（rev = 0）。
 * 本页新分工：书名改由右窗出字（rev = 1）。
 *
 * 物理约束：两窗换画总差一拍——同一轮换手的两个窗口落画节拍恰好相差一拍。
 *  - 先撤旧窗（retire-first）：中间一拍重叠带无字 = 一拍空白，绝不重影；
 *    摄影等这一拍空白即可，领读书名在下一拍恢复，不会漏过整页。
 *  - 先启新窗（activate-first）：中间一拍两窗同出书名 = 一拍重影；
 *    领读始终看得到书名，摄影需等重影拍结束再拍。
 *
 * 完成判据：必须左、右两窗都回报“本页（currentPageId）新分工（rev=1）”，
 * 晚到的旧书页 / 旧分工回报只入留档记录，不参与完成判定。
 */

export type WindowId = 'L' | 'R'
export type HandoffOrder = 'retire-first' | 'activate-first'
export type BandState = 'left' | 'right' | 'ghost' | 'blank' | 'offline'
export type Revision = 0 | 1
export type AckSource = 'beat' | 'reopen' | 'manual'

export type WallPoint = [number, number]

export interface BookPage {
  id: string
  no: number
  label: string
  heading: string
  lines: string[]
}

export interface MachineCorner {
  id: WindowId
  name: string
  short: string
  /** 按左上、右上、右下、左下顺序的实测四角（墙面坐标，cm） */
  corners: WallPoint[]
}

export interface WaitHint {
  /** 这一拍主要提示谁等待 */
  who: 'reader' | 'photographer' | 'both'
  roleLabel: string
  title: string
  text: string
  cue: string
}

export interface WindowRuntime {
  id: WindowId
  online: boolean
  /** 当前落画的书页 */
  pageId: string
  /** 当前画面执行的分工版本：0 旧分工（左窗出字），1 本页新分工（右窗出字） */
  rev: Revision
  /** 该窗当前画面是否在重叠带输出书名 */
  titleOn: boolean
}

export interface Ack {
  pageId: string
  rev: Revision
  at: string
  source: AckSource
}

export interface ReportRecord {
  id: string
  at: string
  window: WindowId
  pageId: string
  rev: Revision
  /** ack = 本页新分工回报并计入完成；late = 晚到的旧页/旧分工回报，仅留档 */
  status: 'ack' | 'late'
  source: AckSource | 'inject'
  reason: string
}

export interface EventRecord {
  id: string
  at: string
  kind: 'init' | 'start' | 'beat' | 'blocked' | 'complete' | 'interrupt' | 'reopen' | 'page' | 'late' | 'reset' | 'order'
  text: string
  tone: 'good' | 'warn' | 'neutral'
}

export interface BeatPlanStep {
  key: string
  /** 动作拍序号（从 1 开始；第 0 拍为旧分工基线） */
  beat: number
  label: string
  detail: string
  apply: { window: WindowId; rev: Revision; titleOn: boolean }[]
  reports: { window: WindowId; rev: Revision }[]
  /** 该拍落画后重叠带的预期状态 */
  bandAfter: BandState
  wait: WaitHint
}

export interface BeatRecord {
  index: number
  at: string
  label: string
  detail: string
  band: BandState
  /** 本拍结束后两窗书名输出状态 */
  titles: Record<WindowId, boolean>
  wait: WaitHint | null
  stepKey?: string
  blocked?: boolean
}

export interface HandoffSession {
  id: string
  pageId: string
  order: HandoffOrder
  phase: 'idle' | 'running' | 'done'
  /** 已执行的计划步数（0 表示停在第 0 拍基线） */
  stepIndex: number
  acks: Record<WindowId, Ack | null>
  startedAt: string | null
  completedAt: string | null
  beats: BeatRecord[]
}

export interface WallState {
  version: 1
  bookTitle: string
  wall: { width: number; height: number }
  overlapBand: { x: number; y: number; width: number; height: number }
  titleAnchor: WallPoint
  pages: BookPage[]
  machines: Record<WindowId, MachineCorner>
  currentPageId: string
  selectedOrder: HandoffOrder
  windows: Record<WindowId, WindowRuntime>
  session: HandoffSession
  reports: ReportRecord[]
  events: EventRecord[]
}

export const BOOK_TITLE = '《白墙读书会读本》'
export const WALL_SIZE = { width: 220, height: 132 }
/** 两机实测四边形的交叠带（墙面坐标 cm），书名压在此带中央 */
export const OVERLAP_BAND = { x: 94, y: 6, width: 34, height: 120 }
export const TITLE_ANCHOR: WallPoint = [111, 27]

export const BOOK_PAGES: BookPage[] = [
  {
    id: 'p-01', no: 1, label: '第 1 页 · 开场', heading: '开场 · 围坐读诗',
    lines: ['领读：各位晚上好，', '今晚我们共读一本小书。', '请把视线交给白墙。'],
  },
  {
    id: 'p-02', no: 2, label: '第 2 页 · 共读一', heading: '第一章 · 墙与光',
    lines: ['"光落在墙上，', '字才第一次有了位置。"', '左机记录本段出字。'],
  },
  {
    id: 'p-03', no: 3, label: '第 3 页 · 共读二', heading: '第二章 · 两个窗口',
    lines: ['两窗拼一面墙，', '书名压在重叠带上。', '本页起，书名交右窗出字。'],
  },
  {
    id: 'p-04', no: 4, label: '第 4 页 · 收束', heading: '收束 · 明日再读',
    lines: ['一拍空白，一拍接上。', '记录留档，换手完成。', '明天同一时间继续。'],
  },
]

export const MACHINES: Record<WindowId, MachineCorner> = {
  L: {
    id: 'L',
    name: '左机 · 左放映窗口',
    short: '左窗',
    corners: [[6, 12], [128, 8], [126, 124], [8, 126]],
  },
  R: {
    id: 'R',
    name: '右机 · 右放映窗口',
    short: '右窗',
    corners: [[92, 9], [214, 12], [212, 125], [96, 127]],
  },
}

export const ORDER_META: Record<HandoffOrder, {
  key: HandoffOrder
  name: string
  tag: string
  summary: string
  middleBand: BandState
  middleCue: string
  decider: string
}> = {
  'retire-first': {
    key: 'retire-first',
    name: '先撤左窗 · 再启右窗',
    tag: '摄影优先（默认裁定）',
    summary: '左窗先在第 1 拍撤下书名，右窗第 2 拍接字；中间只留一拍空白，重叠带绝不重影。',
    middleBand: 'blank',
    middleCue: '第 1 拍＝空白拍，摄影等这一拍过去再拍',
    decider: '本次换手裁定：采用先撤后启，以“一拍空白”换取零重影；领读在第 2 拍即可重新看到书名。',
  },
  'activate-first': {
    key: 'activate-first',
    name: '先启右窗 · 后撤左窗',
    tag: '领读优先（对照演练）',
    summary: '右窗先在第 1 拍打出书名，左窗第 2 拍才撤旧字；中间有一拍两字重叠的重影。',
    middleBand: 'ghost',
    middleCue: '第 1 拍＝重影拍，摄影等这一拍结束再拍',
    decider: '对照顺序：以“一拍重影”保证领读书名不中断；摄影必须跳过第 1 拍拍摄。',
  },
}

let sequence = 0
export function uid(prefix = 'id'): string {
  sequence += 1
  const rand = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID().slice(0, 8)
    : Math.random().toString(36).slice(2, 10)
  return `${prefix}-${Date.now().toString(36)}-${sequence}-${rand}`
}

export function nowIso(): string {
  return new Date().toISOString()
}

export function pageById(state: WallState, pageId: string): BookPage {
  return state.pages.find(page => page.id === pageId) ?? state.pages[0]
}

export function previousPage(state: WallState, pageId: string): BookPage {
  const index = Math.max(0, state.pages.findIndex(page => page.id === pageId))
  return state.pages[(index - 1 + state.pages.length) % state.pages.length]
}

/** 由两窗实时书名输出状态推导重叠带状态 */
export function deriveBand(windows: Record<WindowId, WindowRuntime>): BandState {
  if (!windows.L.online || !windows.R.online) return 'offline'
  const left = windows.L.titleOn
  const right = windows.R.titleOn
  if (left && right) return 'ghost'
  if (left) return 'left'
  if (right) return 'right'
  return 'blank'
}

export const BAND_LABEL: Record<BandState, string> = {
  left: '左窗出字',
  right: '右窗出字',
  ghost: '重影（两窗同出）',
  blank: '空白（无书名）',
  offline: '窗口中断',
}

export function buildPlan(order: HandoffOrder): BeatPlanStep[] {
  if (order === 'retire-first') {
    return [
      {
        key: 'retire-left',
        beat: 1,
        label: '第 1 拍 · 左窗撤字',
        detail: '左窗换画到本页新分工，重叠带不再由左窗出书名；右窗仍停在旧分工画面（不出书名）。两窗换画相差一拍，这一拍先落左窗。',
        apply: [{ window: 'L', rev: 1, titleOn: false }],
        reports: [{ window: 'L', rev: 1 }],
        bandAfter: 'blank',
        wait: {
          who: 'photographer',
          roleLabel: '摄影等待拍',
          title: '第 1 拍是空白拍',
          text: '本拍重叠带没有书名：摄影等这一拍空白结束、右窗下一拍接字后再拍，画面不会出现重影。领读本拍不翻页、不停读，书名下一拍即由右窗接出。',
          cue: '摄影：等第 1 拍空白过去',
        },
      },
      {
        key: 'activate-right',
        beat: 2,
        label: '第 2 拍 · 右窗接字',
        detail: '右窗换画到本页新分工，书名压上重叠带；左窗的新分工回报已到，右窗回报到达后两窗齐备，换手完成。',
        apply: [{ window: 'R', rev: 1, titleOn: true }],
        reports: [{ window: 'R', rev: 1 }],
        bandAfter: 'right',
        wait: {
          who: 'reader',
          roleLabel: '领读恢复拍',
          title: '第 2 拍书名回到重叠带',
          text: '书名改由右窗稳定出字，领读可继续带读；本拍右窗回报本页新分工，两窗回报齐备后显示换手完成。',
          cue: '领读：第 2 拍起照读；摄影可拍',
        },
      },
    ]
  }
  return [
    {
      key: 'activate-right',
      beat: 1,
      label: '第 1 拍 · 右窗先接字',
      detail: '右窗先换画到本页新分工，在重叠带打出书名；左窗仍是旧分工画面、书名尚未撤。两个书名压在同一带上，相差的一拍里同时出现。',
      apply: [{ window: 'R', rev: 1, titleOn: true }],
      reports: [{ window: 'R', rev: 1 }],
      bandAfter: 'ghost',
      wait: {
        who: 'photographer',
        roleLabel: '摄影等待拍',
        title: '第 1 拍是重影拍',
        text: '本拍左右两窗同出书名，重叠带出现一拍重影：摄影务必等这一拍结束（左窗第 2 拍撤旧字）再按快门。领读视角书名不缺，可照常朗读。',
        cue: '摄影：跳过第 1 拍重影',
      },
    },
    {
      key: 'retire-left',
      beat: 2,
      label: '第 2 拍 · 左窗撤旧字',
      detail: '左窗换画到本页新分工、撤下旧书名，重影消失，重叠带只剩右窗书名；左窗回报本页新分工，两窗齐备，换手完成。',
      apply: [{ window: 'L', rev: 1, titleOn: false }],
      reports: [{ window: 'L', rev: 1 }],
      bandAfter: 'right',
      wait: {
        who: 'both',
        roleLabel: '重影解除拍',
        title: '第 2 拍重影解除',
        text: '左窗撤字后重叠带只剩右窗书名，摄影可以拍摄；领读继续。两窗均回报本页新分工，换手完成。',
        cue: '第 2 拍：重影解除，可拍可读',
      },
    },
  ]
}

function baselineBeat(state: WallState): BeatRecord {
  const band = deriveBand(state.windows)
  return {
    index: 0,
    at: nowIso(),
    label: '第 0 拍 · 旧分工在位',
    detail: '两窗按各自实测四角拼出一面墙，书名压在重叠带，旧分工由左窗出字、右窗不出书名。',
    band,
    titles: { L: state.windows.L.titleOn, R: state.windows.R.titleOn },
    wait: null,
  }
}

function idleSession(pageId: string): HandoffSession {
  return {
    id: uid('sess'),
    pageId,
    order: 'retire-first',
    phase: 'idle',
    stepIndex: 0,
    acks: { L: null, R: null },
    startedAt: null,
    completedAt: null,
    beats: [],
  }
}

export function createInitialState(): WallState {
  const current = BOOK_PAGES[2]
  const state: WallState = {
    version: 1,
    bookTitle: BOOK_TITLE,
    wall: { ...WALL_SIZE },
    overlapBand: { ...OVERLAP_BAND },
    titleAnchor: [...TITLE_ANCHOR] as WallPoint,
    pages: BOOK_PAGES.map(page => ({ ...page, lines: [...page.lines] })),
    machines: {
      L: { ...MACHINES.L, corners: MACHINES.L.corners.map(p => [...p] as WallPoint) },
      R: { ...MACHINES.R, corners: MACHINES.R.corners.map(p => [...p] as WallPoint) },
    },
    currentPageId: current.id,
    selectedOrder: 'retire-first',
    windows: {
      L: { id: 'L', online: true, pageId: current.id, rev: 0, titleOn: true },
      R: { id: 'R', online: true, pageId: current.id, rev: 0, titleOn: false },
    },
    session: idleSession(current.id),
    reports: [],
    events: [],
  }
  state.session.order = state.selectedOrder
  state.events.push({
    id: uid('ev'), at: nowIso(), kind: 'init', tone: 'neutral',
    text: '双窗拼墙试校就位：左机、右机按各自实测四角分画，书名压在重叠带；当前旧分工为左窗出字，本页新分工拟交右窗。',
  })
  return state
}

/** 换手是否完成：两窗都回报了“本页 + 新分工 rev1” */
export function handoffComplete(state: WallState): boolean {
  const session = state.session
  if (session.phase !== 'done') return false
  return (['L', 'R'] as WindowId[]).every(id => {
    const ack = session.acks[id]
    return !!ack && ack.pageId === session.pageId && ack.rev === 1
  })
}

export function nextPlanStep(state: WallState): BeatPlanStep | null {
  const session = state.session
  if (session.phase !== 'running') return null
  const plan = buildPlan(session.order)
  return plan[session.stepIndex] ?? null
}

/** 下一拍的目标窗口当前是否中断（中断时该拍换画指令挂起） */
export function nextStepBlocked(state: WallState): boolean {
  const step = nextPlanStep(state)
  if (!step) return false
  return step.apply.some(change => !state.windows[change.window].online)
}

function pushEvent(state: WallState, event: Omit<EventRecord, 'id' | 'at'> & { at?: string }) {
  state.events.push({ id: uid('ev'), at: event.at ?? nowIso(), ...event })
}

function addReport(state: WallState, record: Omit<ReportRecord, 'id' | 'at'> & { at?: string }): ReportRecord {
  const full: ReportRecord = { id: uid('rp'), at: record.at ?? nowIso(), ...record }
  state.reports.unshift(full)
  return full
}

/**
 * 接收一个窗口回报。
 * 与当前换手会话的“本页新分工”匹配 → 记为 ack；
 * 来自旧书页或旧分工（rev0）→ 记为 late，留档但不动完成状态。
 */
export function receiveReport(state: WallState, input: {
  window: WindowId
  pageId: string
  rev: Revision
  source?: AckSource | 'inject'
  at?: string
}): { status: 'ack' | 'late'; report: ReportRecord; complete: boolean } {
  const session = state.session
  const expectsNew = session.phase !== 'idle' && session.pageId === state.currentPageId
  const isCurrentNew = expectsNew && input.pageId === session.pageId && input.rev === 1
  if (isCurrentNew) {
    const at = input.at ?? nowIso()
    const source = (input.source ?? 'manual') as AckSource
    const report = addReport(state, {
      at, window: input.window, pageId: input.pageId, rev: 1,
      status: 'ack', source, reason: '本页新分工（书名归右窗）回报',
    })
    session.acks[input.window] = { pageId: input.pageId, rev: 1, at, source }
    const allAcked = (['L', 'R'] as WindowId[]).every(id => session.acks[id]?.pageId === session.pageId && session.acks[id]?.rev === 1)
    if (allAcked && session.phase !== 'done') {
      session.phase = 'done'
      session.completedAt = at
      pushEvent(state, {
        at, kind: 'complete', tone: 'good',
        text: `换手完成：${MACHINES.L.short}与${MACHINES.R.short}均已回报本页（${pageById(state, session.pageId).label}）的新分工，书名正式由右窗在重叠带接出。`,
      })
    }
    return { status: 'ack', report, complete: handoffComplete(state) }
  }
  const currentLabel = pageById(state, state.currentPageId).label
  const reason = input.pageId !== state.currentPageId
    ? `晚到的旧页回报：来自 ${pageById(state, input.pageId).label}，当前书页为 ${currentLabel}，仅留作记录。`
    : `晚到的旧分工回报：仍报 rev=0（左窗出字），本页新分工为 rev=1（右窗出字），仅留作记录。`
  const report = addReport(state, {
    window: input.window, pageId: input.pageId, rev: input.rev,
    status: 'late', source: input.source ?? 'inject', reason,
  })
  pushEvent(state, { kind: 'late', tone: 'warn', text: `${MACHINES[input.window].short}${reason}` })
  return { status: 'late', report, complete: handoffComplete(state) }
}

/** 开始本页换手；order 省略时使用当前选定顺序 */
export function startHandoff(input: WallState, order?: HandoffOrder): WallState {
  const state = structuredClone(input) as WallState
  const chosen = order ?? state.selectedOrder
  state.selectedOrder = chosen
  const page = pageById(state, state.currentPageId)
  state.session = {
    ...idleSession(state.currentPageId),
    order: chosen,
    phase: 'running',
    startedAt: nowIso(),
    beats: [baselineBeat(state)],
  }
  const meta = ORDER_META[chosen]
  pushEvent(state, {
    kind: 'start', tone: 'neutral',
    text: `开始 ${page.label} 的书名换手，裁定顺序：${meta.name}（${meta.tag}）。${meta.middleCue}。`,
  })
  return state
}

/** 推进一拍：执行计划中的下一个动作拍；目标窗口中断时该拍挂起并留等待记录 */
export function advanceBeat(input: WallState): WallState {
  const state = structuredClone(input) as WallState
  const session = state.session
  const step = nextPlanStep(state)
  if (session.phase !== 'running' || !step) return state

  const blockedWindow = step.apply.find(change => !state.windows[change.window].online)
  if (blockedWindow) {
    const at = nowIso()
    session.beats.push({
      index: session.beats.length, at,
      label: `拍位挂起 · ${step.label}`,
      detail: `${MACHINES[blockedWindow.window].short}当前处于中断状态，“${step.label}”的换画指令暂不落地；请先重开该窗口——重开后会先恢复到当前书页，再推进本拍。`,
      band: deriveBand(state.windows),
      titles: { L: state.windows.L.titleOn, R: state.windows.R.titleOn },
      wait: {
        who: 'both', roleLabel: '等待窗口恢复',
        title: `等待${MACHINES[blockedWindow.window].short}重开`,
        text: '一个窗口中断期间，换手节拍不前进、不产生新回报；重开恢复当前书页后再推进。',
        cue: `先重开${MACHINES[blockedWindow.window].short}，再推进一拍`,
      },
      stepKey: step.key, blocked: true,
    })
    pushEvent(state, { kind: 'blocked', tone: 'warn', text: `${step.label} 挂起：${MACHINES[blockedWindow.window].short}中断中，等待重开恢复当前书页。` })
    return state
  }

  const at = nowIso()
  for (const change of step.apply) {
    const window = state.windows[change.window]
    window.rev = change.rev
    window.titleOn = change.titleOn
    window.pageId = state.currentPageId
  }
  for (const report of step.reports) {
    receiveReport(state, { window: report.window, pageId: session.pageId, rev: report.rev, source: 'beat', at })
  }
  session.stepIndex += 1
  const band = deriveBand(state.windows)
  session.beats.push({
    index: session.beats.length, at,
    label: step.label, detail: step.detail, band,
    titles: { L: state.windows.L.titleOn, R: state.windows.R.titleOn },
    wait: step.wait, stepKey: step.key,
  })
  pushEvent(state, { kind: 'beat', tone: band === 'ghost' ? 'warn' : band === 'blank' ? 'warn' : 'good', text: `${step.label} 落地，重叠带状态：${BAND_LABEL[band]}。${step.wait.cue}` })
  return state
}

/** 中断一个放映窗口：关灯停画，保留其最后状态与已有回报 */
export function interruptWindow(input: WallState, id: WindowId): WallState {
  const state = structuredClone(input) as WallState
  const window = state.windows[id]
  if (!window.online) return state
  window.online = false
  pushEvent(state, {
    kind: 'interrupt', tone: 'warn',
    text: `${MACHINES[id].short}中断：窗口关闭、停止换画与回报；墙面上该侧不再出画。`,
  })
  return state
}

/**
 * 重开一个中断窗口：先恢复到“当前书页”（强制 pageId = currentPageId），
 * 并按该窗已落地的分工版本恢复画面，随后留下一条重开恢复回报。
 */
export function reopenWindow(input: WallState, id: WindowId): WallState {
  const state = structuredClone(input) as WallState
  const window = state.windows[id]
  if (window.online) return state
  window.online = true
  window.pageId = state.currentPageId
  // titleOn 与 rev 已在最后一次拍动作中保留；这里据 rev 校正书名输出，保证恢复一致
  window.titleOn = id === 'R' ? window.rev === 1 : window.rev === 0
  const page = pageById(state, state.currentPageId)
  const restoredDivision = window.rev === 1 ? '本页新分工（右窗出字）' : '旧分工基线（左窗出字）'
  pushEvent(state, {
    kind: 'reopen', tone: 'good',
    text: `${MACHINES[id].short}重开：已先恢复到当前书页 ${page.label}（${state.bookTitle}），按${restoredDivision}落画。`,
  })
  // 若中断前该窗已落在本页新分工，重开后补发一次新分工回报确认；
  // 若仍在旧分工，则恢复动作本身已由事件记录，不算“晚到回报”。
  if (window.rev === 1 && state.session.pageId === state.currentPageId) {
    receiveReport(state, { window: id, pageId: state.currentPageId, rev: 1, source: 'reopen' })
  }
  return state
}

/** 翻到另一书页：两窗基线切到该书页的旧分工，本页换手会话重置 */
export function turnPage(input: WallState, pageId: string): WallState {
  const state = structuredClone(input) as WallState
  if (!state.pages.some(page => page.id === pageId) || pageId === state.currentPageId) return state
  state.currentPageId = pageId
  state.session = idleSession(pageId)
  // 中断中的窗口也同步其书页与基线分工，重开时即落在当前书页
  state.windows.L.pageId = pageId
  state.windows.R.pageId = pageId
  state.windows.L.rev = 0
  state.windows.R.rev = 0
  state.windows.L.titleOn = true
  state.windows.R.titleOn = false
  const page = pageById(state, pageId)
  pushEvent(state, { kind: 'page', tone: 'neutral', text: `翻到当前书页 ${page.label}：两窗按旧分工基线落画（左窗出书名），可对本页重新发起右窗换手。` })
  return state
}

export function selectOrder(input: WallState, order: HandoffOrder): WallState {
  const state = structuredClone(input) as WallState
  state.selectedOrder = order
  if (state.session.phase === 'idle') state.session.order = order
  pushEvent(state, { kind: 'order', tone: 'neutral', text: `换手顺序选择：${ORDER_META[order].name}（${ORDER_META[order].tag}）。${ORDER_META[order].middleCue}。` })
  return state
}

/** 重新演练本页：回到第 0 拍旧分工基线，清空本页会话与 ack（留档记录保留） */
export function resetSession(input: WallState): WallState {
  const state = structuredClone(input) as WallState
  const pageId = state.currentPageId
  state.session = { ...idleSession(pageId), order: state.selectedOrder }
  state.windows.L = { id: 'L', online: true, pageId, rev: 0, titleOn: true }
  state.windows.R = { id: 'R', online: true, pageId, rev: 0, titleOn: false }
  pushEvent(state, { kind: 'reset', tone: 'neutral', text: '本页换手演练已重置到第 0 拍：旧分工（左窗出字）在位；历史回报与晚到留档保留。' })
  return state
}

/** 注入一条“晚到的旧页回报”：默认来自上一页、旧分工（左窗） */
export function injectLateReport(input: WallState, payload?: Partial<{ window: WindowId; pageId: string; rev: Revision }>): WallState {
  const state = structuredClone(input) as WallState
  const stalePage = previousPage(state, state.currentPageId)
  const report = {
    window: payload?.window ?? 'L',
    pageId: payload?.pageId ?? stalePage.id,
    rev: (payload?.rev ?? 0) as Revision,
  }
  receiveReport(state, { ...report, source: 'inject' })
  return state
}

/** 恢复到出厂演示状态（清空本功能的本地记录） */
export function resetAll(): WallState {
  return createInitialState()
}

/** 导出交接记录为可序列化对象 */
export function wallRecordSnapshot(state: WallState) {
  return {
    feature: '双窗拼墙·书名换手',
    bookTitle: state.bookTitle,
    wall: state.wall,
    currentPage: pageById(state, state.currentPageId),
    order: state.session.order,
    session: {
      phase: state.session.phase,
      stepIndex: state.session.stepIndex,
      acks: state.session.acks,
      startedAt: state.session.startedAt,
      completedAt: state.session.completedAt,
      beats: state.session.beats.map(beat => ({ index: beat.index, label: beat.label, band: beat.band, at: beat.at })),
    },
    complete: handoffComplete(state),
    reports: state.reports,
    events: state.events,
  }
}
