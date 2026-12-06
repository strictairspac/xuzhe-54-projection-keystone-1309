<script setup lang="ts">
import { computed } from 'vue'
import {
  BAND_LABEL,
  buildPlan,
  ORDER_META,
  type BandState,
  type WallState,
} from '../../domain/wallHandoff'

const props = defineProps<{ state: WallState }>()

const effectiveOrder = computed(() =>
  props.state.session.phase === 'idle' ? props.state.selectedOrder : props.state.session.order,
)
const plan = computed(() => buildPlan(effectiveOrder.value))
const meta = computed(() => ORDER_META[effectiveOrder.value])

type CardStatus = 'done' | 'current' | 'pending' | 'blocked'
interface BeatCard {
  key: string
  beat: number
  title: string
  detail: string
  band: BandState
  cue: string
  who: string
  status: CardStatus
  blocked?: boolean
}

const cards = computed<BeatCard[]>(() => {
  const session = props.state.session
  const rows: BeatCard[] = [{
    key: 'baseline',
    beat: 0,
    title: '第 0 拍 · 旧分工在位',
    detail: '左窗按旧分工在重叠带出书名，右窗不出字；换手指令尚未开始。',
    band: 'left',
    cue: '常态：领读看左窗书名，摄影可拍',
    who: 'both',
    status: session.phase === 'idle' ? 'pending' : 'done',
  }]
  plan.value.forEach((step, index) => {
    const blockedRecord = session.beats.find(beat => beat.blocked && beat.stepKey === step.key)
    let status: CardStatus = 'pending'
    if (session.stepIndex > index) status = 'done'
    else if (session.phase === 'running' && session.stepIndex === index) {
      status = blockedRecord ? 'blocked' : 'current'
    }
    rows.push({
      key: step.key,
      beat: step.beat,
      title: step.label,
      detail: step.detail,
      band: step.bandAfter,
      cue: step.wait.cue,
      who: step.wait.roleLabel,
      status,
      blocked: status === 'blocked',
    })
  })
  return rows
})

const currentCue = computed(() => {
  const session = props.state.session
  if (session.phase === 'done') {
    return { who: 'both', title: '换手完成 · 无需再等', text: '两窗都已回报本页新分工，书名稳定由右窗压在重叠带；领读照读，摄影可拍。', cue: '完成' }
  }
  if (session.phase === 'running') {
    const step = plan.value[session.stepIndex]
    const blocked = session.beats.some(beat => beat.blocked && beat.stepKey === step?.key)
    if (blocked) {
      return { who: 'both', title: '有一拍挂起：等窗口重开', text: '目标窗口中断，本拍换画不落地、不产生新回报；重开后窗口先恢复当前书页，再推进这一拍。', cue: '先重开中断窗口' }
    }
    if (step) return { who: step.wait.who, title: `下一拍要等：${step.wait.title}`, text: step.wait.text, cue: step.wait.cue }
  }
  const first = plan.value[0]
  return { who: first.wait.who, title: `裁定顺序：${meta.value.name}`, text: `${meta.value.summary} 开始后第一个需要等待的拍：${first.wait.text}`, cue: meta.value.middleCue }
})
</script>

<template>
  <section class="beat-track panel" data-testid="beat-track" :data-order="effectiveOrder">
    <header class="beat-head">
      <div><h2>换手节拍轨</h2><p>两窗换画总差一拍。卡片标明每一拍重叠带是出字、重影还是空白，以及<b>领读</b>与<b>摄影</b>各自要等哪一拍。</p></div>
      <StatusPill :tone="state.session.phase === 'done' ? 'good' : state.session.phase === 'running' ? 'warn' : 'neutral'" data-testid="beat-phase-pill">
        {{ state.session.phase === 'done' ? '换手完成' : state.session.phase === 'running' ? `进行中 · 已落 ${state.session.stepIndex}/${plan.length} 拍` : '未开始 · 可先选顺序' }}
      </StatusPill>
    </header>

    <div class="wait-cue" :data-who="currentCue.who" data-testid="wait-cue" role="status">
      <span class="wait-cue-tag">{{ currentCue.cue }}</span>
      <div><strong>{{ currentCue.title }}</strong><p>{{ currentCue.text }}</p></div>
    </div>

    <ol class="beat-cards">
      <li v-for="card in cards" :key="card.key"
        class="beat-card"
        :class="['is-' + card.status, 'band-' + card.band]"
        :data-testid="'beat-card-' + card.beat"
        :data-status="card.status"
        :data-current="card.status === 'current' || card.status === 'blocked'">
        <div class="beat-card-top">
          <span class="beat-no" :data-testid="'beat-no-' + card.beat">{{ card.beat === 0 ? '0' : card.beat }}</span>
          <span class="beat-band" :data-band="card.band" :data-testid="'beat-band-' + card.beat">{{ BAND_LABEL[card.band] }}</span>
        </div>
        <h3>{{ card.title }}</h3>
        <p class="beat-detail">{{ card.detail }}</p>
        <p class="beat-cue-line"><span class="role-chip" :data-who="card.who">{{ card.who === 'photographer' ? '摄影' : card.who === 'reader' ? '领读' : '领读+摄影' }}</span>{{ card.cue }}</p>
        <span v-if="card.status === 'done'" class="beat-state done">已落画</span>
        <span v-else-if="card.status === 'current'" class="beat-state current" data-testid="beat-current">当前待推进</span>
        <span v-else-if="card.status === 'blocked'" class="beat-state blocked" data-testid="beat-blocked">挂起 · 等窗口重开</span>
        <span v-else class="beat-state pending">待执行</span>
      </li>
    </ol>
  </section>
</template>

<style scoped>
.beat-head { display: flex; justify-content: space-between; align-items: start; gap: 16px; margin-bottom: 14px; }
.beat-head h2 { margin-bottom: 4px; }
.beat-head p { margin: 0; font-size: 13.5px; max-width: 70ch; }
.wait-cue { display: flex; gap: 13px; align-items: start; border: 1px solid var(--line); border-left: 4px solid var(--accent); background: var(--bg); padding: 12px 14px; margin-bottom: 16px; }
.wait-cue[data-who='photographer'] { border-left-color: var(--warn); }
.wait-cue[data-who='reader'] { border-left-color: var(--good); }
.wait-cue-tag { flex: none; font: 600 12px var(--code); color: var(--inverse); background: var(--accent); padding: 4px 9px; border-radius: 2px; white-space: nowrap; margin-top: 2px; }
.wait-cue[data-who='photographer'] .wait-cue-tag { background: var(--warn); }
.wait-cue[data-who='reader'] .wait-cue-tag { background: var(--good); }
.wait-cue strong { font-size: 14.5px; }
.wait-cue p { margin: 3px 0 0; font-size: 13px; }
.beat-cards { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 12px; }
.beat-card { position: relative; border: 1px solid var(--line); background: var(--panel); padding: 13px 14px 15px; display: flex; flex-direction: column; gap: 7px; min-width: 0; }
.beat-card.is-done { border-color: color-mix(in oklch, var(--good) 45%, var(--line)); background: color-mix(in oklch, var(--good) 7%, var(--panel)); }
.beat-card.is-current { border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent) inset; }
.beat-card.is-blocked { border-color: var(--warn); border-style: dashed; }
.beat-card.is-pending { opacity: .78; }
.beat-card-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.beat-no { width: 30px; height: 30px; display: grid; place-items: center; font: 600 15px var(--code); background: var(--panel-strong); border: 1px solid var(--line); border-radius: 50%; }
.beat-card.is-current .beat-no, .beat-card.is-blocked .beat-no { background: var(--accent); color: var(--inverse); border-color: var(--accent); }
.beat-band { font-size: 12px; font-weight: 600; padding: 3px 9px; border-radius: 2px; background: var(--panel-strong); color: var(--muted); white-space: nowrap; }
.beat-band[data-band='left'], .beat-band[data-band='right'] { color: var(--good); }
.beat-band[data-band='ghost'] { color: var(--warn); background: color-mix(in oklch, var(--warn) 14%, var(--panel)); }
.beat-band[data-band='blank'] { color: var(--accent); background: color-mix(in oklch, var(--accent) 12%, var(--panel)); }
.beat-band[data-band='offline'] { color: var(--warn); }
.beat-card h3 { font-size: 15px; margin: 0; }
.beat-detail { font-size: 12.5px; margin: 0; color: var(--muted); }
.beat-cue-line { margin: auto 0 0; font-size: 12.5px; color: var(--fg); display: flex; align-items: center; gap: 7px; flex-wrap: wrap; }
.role-chip { flex: none; font-size: 11px; font-weight: 600; padding: 1px 7px; border-radius: 2px; background: var(--panel-strong); border: 1px solid var(--line); color: var(--muted); }
.beat-state { position: absolute; top: 12px; right: 14px; font-size: 11px; font-weight: 600; }
.beat-state.done { color: var(--good); }
.beat-state.current { color: var(--accent); }
.beat-state.blocked { color: var(--warn); }
.beat-card-top { padding-right: 64px; }
@media (max-width: 720px) { .beat-head { flex-direction: column; } .wait-cue { flex-direction: column; } }
</style>
