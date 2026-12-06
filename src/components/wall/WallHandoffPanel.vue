<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  ORDER_META,
  handoffComplete,
  nextStepBlocked,
  type HandoffOrder,
} from '../../domain/wallHandoff'
import { exportWallRecord } from '../../core/wallExport'
import { useWall, wallSession } from '../../store'
import WallStage from './WallStage.vue'
import BeatTrack from './BeatTrack.vue'
import WindowCard from './WindowCard.vue'
import WallLogs from './WallLogs.vue'

const app = useWall()
const state = computed(() => app.state)
const complete = computed(() => handoffComplete(state.value))
const blocked = computed(() => nextStepBlocked(state.value))
const currentPage = computed(() => state.value.pages.find(page => page.id === state.value.currentPageId) ?? state.value.pages[0])
const orderMeta = computed(() => ORDER_META[state.value.selectedOrder])

const autoplay = ref(false)
let timer: ReturnType<typeof window.setInterval> | undefined

function stopAutoplay() {
  autoplay.value = false
  if (timer !== undefined) {
    window.clearInterval(timer)
    timer = undefined
  }
}

function tick() {
  wallSession.advance()
  const latest = wallSession.state()
  if (latest.session.phase === 'done' || nextStepBlocked(latest)) stopAutoplay()
}

function toggleAutoplay() {
  if (autoplay.value) {
    stopAutoplay()
    return
  }
  if (state.value.session.phase === 'idle') wallSession.start()
  else if (state.value.session.phase === 'done') {
    wallSession.resetSession()
    wallSession.start()
  }
  autoplay.value = true
  timer = window.setInterval(tick, 1000)
}

function chooseOrder(order: HandoffOrder) {
  if (state.value.session.phase === 'running') return
  stopAutoplay()
  wallSession.selectOrder(order)
}

function choosePage(pageId: string) {
  stopAutoplay()
  wallSession.turnPage(pageId)
}

function runExport() {
  exportWallRecord(state.value)
}

onMounted(() => {
  ;(window as unknown as { __wallHandoff?: unknown }).__wallHandoff = wallSession
})
onBeforeUnmount(stopAutoplay)
</script>

<template>
  <section class="wall-handoff" data-testid="wall-handoff-panel">
    <header class="wall-panel-head">
      <div>
        <span class="wall-kicker">试校页面 · 双窗拼墙</span>
        <h2>两个放映窗口拼一面墙，书名换手一拍一拍来</h2>
        <p>左右机按各自实测四角分画，四边形交叠出重叠带，书名压在带上。旧分工由左窗出字，本页新分工交给右窗；下面的节拍轨标出每一拍谁要等。</p>
      </div>
      <div class="wall-head-status">
        <StatusPill :tone="complete ? 'good' : state.session.phase === 'running' ? 'warn' : 'neutral'" data-testid="handoff-state">
          {{ complete ? '换手完成' : state.session.phase === 'running' ? `换手进行中 · 第 ${state.session.stepIndex} 拍已落` : '待换手 · 旧分工左窗出字' }}
        </StatusPill>
        <AppButton secondary data-testid="export-wall" @click="runExport">导出换手记录</AppButton>
      </div>
    </header>

    <div v-if="complete" class="complete-banner" data-testid="handoff-complete" role="status">
      <span class="complete-mark">✓</span>
      <div>
        <strong>换手完成：两窗都回报了本页的新分工</strong>
        <p>左窗、右窗均已回报「{{ currentPage.label }} · rev=1（书名归右窗）」，《{{ state.bookTitle.replace(/[《》]/g, '') }}》现在由右窗压在重叠带出字。晚到的旧页回报只在留档记录中。</p>
      </div>
    </div>

    <div class="wall-control-grid">
      <section class="panel wall-control-block">
        <h3>当前书页</h3>
        <div class="page-tabs" role="tablist" aria-label="选择书页">
          <button v-for="page in state.pages" :key="page.id" type="button" role="tab"
            class="page-tab" :aria-pressed="page.id === state.currentPageId"
            :class="{ active: page.id === state.currentPageId }"
            :data-testid="'page-tab-' + page.id"
            @click="choosePage(page.id)">{{ page.label }}</button>
        </div>
        <div class="page-script" data-testid="current-page-card">
          <strong>{{ currentPage.heading }}</strong>
          <p v-for="(line, index) in currentPage.lines" :key="index">{{ line }}</p>
        </div>
      </section>

      <section class="panel wall-control-block">
        <h3>换手顺序裁定 <small>（两窗换画总差一拍）</small></h3>
        <div class="order-options" role="radiogroup" aria-label="换手顺序">
          <button v-for="option in Object.values(ORDER_META)" :key="option.key" type="button" role="radio"
            class="order-option" :aria-checked="state.selectedOrder === option.key"
            :class="{ active: state.selectedOrder === option.key }"
            :disabled="state.session.phase === 'running'"
            :data-testid="'order-' + option.key"
            @click="chooseOrder(option.key)">
            <span class="order-option-head"><strong>{{ option.name }}</strong><StatusPill :tone="option.key === 'retire-first' ? 'good' : 'warn'">{{ option.tag }}</StatusPill></span>
            <span class="order-option-summary">{{ option.summary }}</span>
            <span class="order-option-cue">⏱ {{ option.middleCue }}</span>
          </button>
        </div>
        <p class="order-decision" data-testid="order-decision">{{ orderMeta.decider }}</p>
      </section>
    </div>

    <div class="wall-action-bar panel">
      <div class="wall-action-buttons">
        <AppButton v-if="state.session.phase === 'idle'" primary data-testid="handoff-start"
          @click="wallSession.start()">开始换手 · 左窗交右窗</AppButton>
        <AppButton v-else-if="state.session.phase === 'running'" primary data-testid="beat-next"
          @click="wallSession.advance()">推进一拍{{ blocked ? '（目标窗口中断，将挂起）' : '' }}</AppButton>
        <AppButton v-else primary data-testid="handoff-restart" @click="wallSession.resetSession()">再练一次本页</AppButton>
        <AppButton :primary="autoplay" secondary :aria-pressed="autoplay" data-testid="beat-autoplay" @click="toggleAutoplay">
          {{ autoplay ? '暂停自动走拍' : '自动走拍（每秒一拍）' }}
        </AppButton>
        <AppButton secondary data-testid="handoff-reset" @click="stopAutoplay(); wallSession.resetSession()">重置本页节拍</AppButton>
        <AppButton secondary data-testid="inject-late" @click="wallSession.injectLate()">注入晚到旧页回报</AppButton>
        <AppButton secondary data-testid="wall-reset-all" @click="stopAutoplay(); wallSession.resetAll()">恢复初始演示</AppButton>
      </div>
      <p class="wall-action-hint">
        领读要的是不漏字，摄影要的是不拍重影：默认裁定<b>先撤左窗、再启右窗</b>，中间第 1 拍是<b>空白拍</b>，
        请摄影等这一拍；切换到「先启右窗」可对照演练第 1 拍的<b>重影拍</b>。中断的窗口重开后会先恢复当前书页。
      </p>
    </div>

    <WallStage :state="state" />
    <BeatTrack :state="state" />

    <div class="wall-window-grid">
      <WindowCard id="L" />
      <WindowCard id="R" />
    </div>

    <WallLogs :state="state" />
  </section>
</template>

<style scoped>
.wall-handoff { display: grid; gap: 18px; margin-bottom: 26px; }
.wall-panel-head { display: flex; justify-content: space-between; gap: 22px; align-items: flex-start; flex-wrap: wrap; }
.wall-kicker { color: var(--accent); font: 600 12px var(--code); letter-spacing: .14em; }
.wall-panel-head h2 { font-size: clamp(22px, 2.4vw, 30px); margin: 6px 0 8px; letter-spacing: -.02em; }
.wall-panel-head p { margin: 0; max-width: 72ch; font-size: 14px; }
.wall-head-status { display: flex; flex-direction: column; align-items: flex-end; gap: 10px; }
.complete-banner { display: flex; gap: 14px; align-items: flex-start; border: 1px solid color-mix(in oklch, var(--good) 55%, var(--line)); background: color-mix(in oklch, var(--good) 9%, var(--panel)); padding: 15px 18px; }
.complete-mark { width: 30px; height: 30px; flex: none; display: grid; place-items: center; background: var(--good); color: var(--inverse); border-radius: 50%; font-weight: 700; }
.complete-banner strong { font-size: 16px; }
.complete-banner p { margin: 4px 0 0; font-size: 13.5px; }
.wall-control-grid { display: grid; grid-template-columns: minmax(260px, .8fr) minmax(0, 1.2fr); gap: 16px; }
.wall-control-block { padding: 16px 18px; }
.wall-control-block h3 { font-size: 16px; margin-bottom: 11px; }
.wall-control-block h3 small { font-weight: 400; color: var(--muted); font-size: 12px; }
.page-tabs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 7px; margin-bottom: 12px; }
.page-tab { text-align: left; padding: 8px 10px; border: 1px solid var(--line); background: var(--bg); color: var(--fg); font-size: 13px; }
.page-tab.active { border-color: var(--accent); background: var(--panel-strong); box-shadow: inset 3px 0 0 var(--accent); font-weight: 600; }
.page-script { border: 1px dashed var(--line); padding: 11px 13px; background: var(--bg); }
.page-script strong { font-size: 14px; color: var(--accent); }
.page-script p { margin: 5px 0 0; font-size: 13px; }
.order-options { display: grid; gap: 9px; }
.order-option { display: grid; gap: 5px; text-align: left; padding: 11px 13px; border: 1px solid var(--line); background: var(--bg); color: var(--fg); }
.order-option.active { border-color: var(--accent); background: var(--panel-strong); box-shadow: inset 4px 0 0 var(--accent); }
.order-option:disabled { opacity: .6; cursor: default; }
.order-option-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.order-option-head strong { font-size: 14.5px; }
.order-option-summary { font-size: 12.5px; color: var(--muted); }
.order-option-cue { font-size: 12.5px; font-weight: 600; color: var(--warn); }
.order-decision { margin: 10px 0 0; font-size: 12.5px; color: var(--fg); border-left: 3px solid var(--accent); padding-left: 10px; }
.wall-action-bar { padding: 15px 18px; display: grid; gap: 10px; }
.wall-action-buttons { display: flex; flex-wrap: wrap; gap: 10px; }
.wall-action-hint { margin: 0; font-size: 13px; }
.wall-window-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
@media (max-width: 980px) { .wall-control-grid, .wall-window-grid { grid-template-columns: 1fr; } .wall-head-status { align-items: flex-start; } }
</style>
