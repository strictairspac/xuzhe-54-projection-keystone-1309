<script setup lang="ts">
import { computed } from 'vue'
import {
  BAND_LABEL,
  deriveBand,
  pageById,
  type WallPoint,
  type WallState,
  type WindowId,
} from '../../domain/wallHandoff'

const props = defineProps<{ state: WallState }>()

const band = computed(() => deriveBand(props.state.windows))
const currentPage = computed(() => pageById(props.state, props.state.currentPageId))

const viewBox = '-16 -16 244 156'

function pointsAttr(corners: WallPoint[]): string {
  return corners.map(([x, y]) => `${x},${y}`).join(' ')
}

/** 求水平扫描线 y 与凸四边形左右边的交点，用于让“书页行”跟随梯形 */
function spanAtY(corners: WallPoint[], y: number): [number, number] | null {
  const crossings: number[] = []
  for (let i = 0; i < corners.length; i++) {
    const [x1, y1] = corners[i]
    const [x2, y2] = corners[(i + 1) % corners.length]
    if ((y1 <= y && y < y2) || (y2 <= y && y < y1)) {
      const ratio = (y - y1) / (y2 - y1)
      crossings.push(x1 + (x2 - x1) * ratio)
    }
  }
  if (crossings.length < 2) return null
  return [Math.min(...crossings), Math.max(...crossings)]
}

const contentRows = computed(() => {
  const rows: Record<WindowId, { y: number; x: number; w: number; heading?: boolean }[]> = { L: [], R: [] }
  const ys = [46, 58, 70, 82, 94, 106]
  ;(['L', 'R'] as WindowId[]).forEach(id => {
    const corners = props.state.machines[id].corners
    ys.forEach((y, index) => {
      const span = spanAtY(corners, y)
      if (!span) return
      const inset = 7
      const x = span[0] + inset
      const w = Math.max(6, span[1] - span[0] - inset * 2 - (index === 0 ? 18 : 0))
      rows[id].push({ y, x, w, heading: index === 0 })
    })
  })
  return rows
})

const cornerIndex = ['①', '②', '③', '④']

function titlePosition(id: WindowId): { x: number; y: number; cls: string } {
  const [ax, ay] = props.state.titleAnchor
  if (band.value === 'ghost') {
    if (id === 'L') return { x: ax - 2.6, y: ay + 0.8, cls: 'ghost-copy ghost-copy-a' }
    return { x: ax + 2.6, y: ay - 0.6, cls: 'ghost-copy ghost-copy-b' }
  }
  if (id === 'L') return { x: ax - 0.6, y: ay, cls: 'title-copy single' }
  return { x: ax + 0.6, y: ay, cls: 'title-copy single' }
}

const quadCenter = (corners: WallPoint[]): WallPoint => {
  const sum = corners.reduce<WallPoint>((acc, [x, y]) => [acc[0] + x, acc[1] + y], [0, 0])
  return [sum[0] / corners.length, sum[1] / corners.length]
}

/** 书名副本统一在所有四边形之上的顶层绘制，避免后画的窗口多边形盖住书名 */
const titleCopies = computed(() =>
  (['L', 'R'] as WindowId[])
    .filter(id => props.state.windows[id].online && props.state.windows[id].titleOn)
    .map(id => ({ id, ...titlePosition(id) })),
)
</script>

<template>
  <div class="wall-stage" :data-band="band" :data-order="state.session.order" data-testid="wall-stage">
    <div class="wall-stage-top">
      <span class="wall-stage-title">双窗拼墙 · 实测四角分画</span>
      <StatusPill :tone="band === 'ghost' || band === 'blank' || band === 'offline' ? 'warn' : 'good'" data-testid="wall-band-pill">
        重叠带：{{ BAND_LABEL[band] }}
      </StatusPill>
    </div>
    <svg class="wall-svg" :viewBox="viewBox" role="img" aria-label="左机与右机按各自实测四角投射并拼成一面墙，书名位于两窗重叠带">
      <defs>
        <clipPath v-for="id in (['L', 'R'] as WindowId[])" :key="'clip-' + id" :id="'quad-clip-' + id">
          <polygon :points="pointsAttr(state.machines[id].corners)" />
        </clipPath>
        <linearGradient id="wall-surface-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="var(--panel)" />
          <stop offset="100%" stop-color="var(--panel-strong)" />
        </linearGradient>
      </defs>

      <!-- 目标墙面区域 220 × 132 cm -->
      <rect class="wall-surface" x="0" y="0" :width="state.wall.width" :height="state.wall.height" rx="1.5" fill="url(#wall-surface-grad)" />
      <g class="wall-grid" aria-hidden="true">
        <line v-for="x in [22, 44, 66, 88, 110, 132, 154, 176, 198]" :key="'gx-' + x" :x1="x" y1="0" :x2="x" :y2="state.wall.height" />
        <line v-for="y in [22, 44, 66, 88, 110]" :key="'gy-' + y" x1="0" :y1="y" :x2="state.wall.width" :y2="y" />
      </g>
      <rect class="wall-frame" x="0" y="0" :width="state.wall.width" :height="state.wall.height" rx="1.5" />
      <text class="wall-dim" x="110" y="-7" text-anchor="middle">白墙坐标边 {{ state.wall.width }} cm</text>
      <text class="wall-dim" x="-8" y="66" text-anchor="middle" transform="rotate(-90 -8 66)">{{ state.wall.height }} cm</text>

      <!-- 重叠带 -->
      <rect class="overlap-band" :x="state.overlapBand.x" :y="state.overlapBand.y"
        :width="state.overlapBand.width" :height="state.overlapBand.height" data-testid="overlap-band" />
      <text class="band-label" :x="state.titleAnchor[0]" y="13" text-anchor="middle">重叠带</text>

      <!-- 两个放映窗口各自的实测四边形与画面 -->
      <g v-for="id in (['L', 'R'] as WindowId[])" :key="'win-' + id"
        :class="['window-group', 'window-group-' + id, { 'is-offline': !state.windows[id].online }]"
        :data-testid="'window-group-' + id" :data-online="state.windows[id].online">
        <polygon
          class="window-quad"
          :class="'window-quad-' + id"
          :points="pointsAttr(state.machines[id].corners)"
          :data-testid="'window-quad-' + id"
          :data-window="id"
          :aria-label="state.machines[id].name + ' 实测四角四边形'"
        >
          <title>{{ state.machines[id].name }}：{{ state.machines[id].corners.map(p => '(' + p[0] + ',' + p[1] + ')').join(' ') }}</title>
        </polygon>

        <g :clip-path="'url(#quad-clip-' + id + ')'" class="page-content" aria-hidden="true">
          <rect v-for="(row, index) in contentRows[id]" :key="'row-' + id + '-' + index"
            class="page-line" :class="{ heading: row.heading }"
            :x="row.x" :y="row.y" :width="row.w" :height="row.heading ? 3.4 : 2.1" rx="1" />
          <text v-if="state.windows[id].online" class="page-folio"
            :x="quadCenter(state.machines[id].corners)[0]" :y="120" text-anchor="middle">
            {{ currentPage.label.split(' · ')[0] }}
          </text>
        </g>

        <!-- 实测四角标记与序号 -->
        <g class="corner-marks">
          <g v-for="(point, index) in state.machines[id].corners" :key="'corner-' + id + '-' + index"
            :data-testid="'corner-' + id + '-' + index">
            <circle :cx="point[0]" :cy="point[1]" r="2.6" class="corner-dot" />
            <text :x="point[0] + (index === 1 || index === 2 ? 4 : -4)"
              :y="point[1] + (index >= 2 ? 6 : -4)"
              :text-anchor="index === 1 || index === 2 ? 'start' : 'end'" class="corner-index">{{ cornerIndex[index] }}</text>
          </g>
        </g>

        <!-- 窗口铭牌 -->
        <g class="window-plate" :transform="'translate(' + state.machines[id].corners[0][0] + ',' + state.machines[id].corners[0][1] + ')'">
          <rect x="0" y="-15" width="30" height="11" rx="1.5" class="plate-bg" />
          <text x="15" y="-7" text-anchor="middle" class="plate-text">{{ state.machines[id].short }}</text>
        </g>

        <!-- 中断遮罩 -->
        <g v-if="!state.windows[id].online" class="offline-mark" :data-testid="'offline-mark-' + id">
          <rect :x="state.machines[id].corners.reduce((m, p) => Math.min(m, p[0]), 999)"
            :y="state.machines[id].corners.reduce((m, p) => Math.min(m, p[1]), 999)"
            :width="Math.max(...state.machines[id].corners.map(p => p[0])) - Math.min(...state.machines[id].corners.map(p => p[0]))"
            :height="Math.max(...state.machines[id].corners.map(p => p[1])) - Math.min(...state.machines[id].corners.map(p => p[1]))"
            class="offline-veil" />
          <text :x="quadCenter(state.machines[id].corners)[0]" :y="quadCenter(state.machines[id].corners)[1]"
            text-anchor="middle" class="offline-text">窗口中断</text>
        </g>
      </g>

      <!-- 书名顶层：压在重叠带；重影拍同时绘制左右两份错位副本 -->
      <g class="title-layer" aria-hidden="false">
        <text v-for="copy in titleCopies" :key="'title-' + copy.id"
          :x="copy.x" :y="copy.y"
          :class="['book-title-copy', copy.cls]"
          :data-testid="'book-title-' + copy.id"
          :data-window="copy.id"
          text-anchor="middle"
        >{{ state.bookTitle }}</text>
      </g>
    </svg>
    <div class="wall-legend">
      <span><i class="legend-swatch swatch-L" />左机实测四边形</span>
      <span><i class="legend-swatch swatch-R" />右机实测四边形</span>
      <span><i class="legend-swatch swatch-band" />两窗重叠带（书名位）</span>
      <span class="legend-note">坐标单位 cm · 四角顺序：左上 ① 右上 ② 右下 ③ 左下 ④</span>
    </div>
  </div>
</template>

<style scoped>
.wall-stage { border: 1px solid var(--line); background: var(--panel); padding: 14px 16px 12px; min-width: 0; }
.wall-stage-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 8px; flex-wrap: wrap; }
.wall-stage-title { font-weight: 600; font-size: 15px; }
.wall-svg { display: block; width: 100%; max-width: 1040px; height: auto; margin: 0 auto; background: var(--bg); border: 1px solid var(--line); }
.wall-surface { stroke: none; }
.wall-grid line { stroke: var(--line); stroke-width: .35; opacity: .55; }
.wall-frame { fill: none; stroke: var(--muted); stroke-width: 1.1; }
.wall-dim { fill: var(--muted); font: 600 6.4px var(--code); }
.overlap-band { fill: color-mix(in oklch, var(--accent) 14%, transparent); stroke: var(--accent); stroke-width: .8; stroke-dasharray: 3 2; }
.band-label { fill: var(--accent); font: 600 6px var(--heading); letter-spacing: .12em; }
.window-quad { stroke-width: 1.6; stroke-linejoin: round; vector-effect: non-scaling-stroke; transition: opacity .2s ease; }
.window-quad-L { fill: color-mix(in oklch, var(--accent) 16%, var(--panel)); stroke: var(--accent); }
.window-quad-R { fill: color-mix(in oklch, var(--good) 13%, var(--panel)); stroke: var(--good); }
.window-group.is-offline .window-quad { fill: color-mix(in oklch, var(--ink) 12%, var(--panel)); stroke: var(--muted); stroke-dasharray: 5 3; opacity: .75; }
.page-line { fill: var(--muted); opacity: .38; }
.page-line.heading { fill: var(--fg); opacity: .55; }
.page-folio { fill: var(--muted); font: 600 5.4px var(--code); opacity: .8; }
.corner-dot { fill: var(--panel); stroke: var(--fg); stroke-width: 1; }
.corner-index { fill: var(--fg); font: 600 6.2px var(--heading); }
.plate-bg { fill: var(--fg); opacity: .82; }
.plate-text { fill: var(--bg); font: 600 7.2px var(--heading); }
.offline-veil { fill: oklch(.2 .02 var(--hue) / .72); }
.offline-text { fill: var(--inverse); font: 600 11px var(--heading); letter-spacing: .2em; }
.title-layer { pointer-events: none; }
.book-title-copy { font-family: var(--heading); font-weight: 600; font-size: 7.4px; letter-spacing: .08em; fill: var(--fg); paint-order: stroke; stroke: var(--bg); stroke-width: 1.5; }
.book-title-copy.ghost-copy-a { fill: var(--warn); opacity: .82; stroke-width: 1; }
.book-title-copy.ghost-copy-b { fill: var(--accent); opacity: .82; stroke-width: 1; }
.wall-stage[data-band='ghost'] { border-color: var(--warn); box-shadow: 0 0 0 1px color-mix(in oklch, var(--warn) 55%, transparent); }
.wall-stage[data-band='blank'] { border-color: var(--accent); }
.wall-stage[data-band='offline'] { border-style: dashed; }
.wall-legend { display: flex; flex-wrap: wrap; gap: 14px; margin-top: 10px; font-size: 12px; color: var(--muted); align-items: center; }
.wall-legend span { display: inline-flex; align-items: center; gap: 6px; }
.legend-swatch { width: 12px; height: 12px; display: inline-block; border: 1.5px solid; }
.swatch-L { background: color-mix(in oklch, var(--accent) 22%, var(--panel)); border-color: var(--accent); }
.swatch-R { background: color-mix(in oklch, var(--good) 18%, var(--panel)); border-color: var(--good); }
.swatch-band { background: color-mix(in oklch, var(--accent) 14%, transparent); border-color: var(--accent); border-style: dashed; }
.legend-note { margin-left: auto; font-family: var(--code); font-size: 11px; }
@media (max-width: 720px) { .legend-note { margin-left: 0; } .wall-svg { max-height: none; } }
</style>
