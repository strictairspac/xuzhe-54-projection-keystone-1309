<script setup lang="ts">
import { computed } from 'vue'
import { rowTime } from '../../core/workspace'
import { pageById, type WallState } from '../../domain/wallHandoff'

const props = defineProps<{ state: WallState }>()

const acks = computed(() => props.state.reports.filter(report => report.status === 'ack'))
const late = computed(() => props.state.reports.filter(report => report.status === 'late'))
const events = computed(() => props.state.events.slice(0, 40))

function windowLabel(id: 'L' | 'R') {
  return id === 'L' ? '左窗' : '右窗'
}
function sourceLabel(source: string) {
  if (source === 'beat') return '拍内回报'
  if (source === 'reopen') return '重开恢复回报'
  if (source === 'inject') return '模拟晚到'
  return '手动回报'
}
function revLabel(rev: number) {
  return rev === 1 ? '新分工（右窗出字）' : '旧分工（左窗出字）'
}
</script>

<template>
  <div class="wall-logs-grid">
    <section class="panel log-panel" data-testid="report-log">
      <h2>两窗回报 · 本页新分工 <span class="log-count">{{ acks.length }}</span></h2>
      <p class="log-hint">只有“当前书页 + rev=1 新分工”的回报计入换手完成。</p>
      <p v-if="!acks.length" class="log-empty">还没有本页新分工回报：开始换手并推进节拍后，两窗会逐拍回报。</p>
      <ol class="report-list">
        <li v-for="report in acks" :key="report.id" class="report-row ack" :data-testid="'ack-row-' + report.window">
          <StatusPill tone="good">已计入</StatusPill>
          <div class="report-body">
            <strong>{{ windowLabel(report.window) }} · {{ pageById(state, report.pageId).label }}</strong>
            <small>{{ revLabel(report.rev) }} · {{ sourceLabel(report.source) }} · {{ rowTime(report.at) }}</small>
          </div>
        </li>
      </ol>
    </section>

    <section class="panel log-panel" data-testid="late-log">
      <h2>晚到的旧页回报 · 留作记录 <span class="log-count warn">{{ late.length }}</span></h2>
      <p class="log-hint">迟到的旧书页或旧分工回报只归档留痕，不改变当前分工，也不触发换手完成。</p>
      <p v-if="!late.length" class="log-empty">暂无晚到回报。可用“注入晚到旧页回报”演练留档规则。</p>
      <ol class="report-list">
        <li v-for="report in late" :key="report.id" class="report-row late" data-testid="late-record">
          <StatusPill tone="warn">留档</StatusPill>
          <div class="report-body">
            <strong>{{ windowLabel(report.window) }} · {{ pageById(state, report.pageId).label }} · {{ revLabel(report.rev) }}</strong>
            <small>{{ report.reason }}</small>
            <small>{{ rowTime(report.at) }} · {{ sourceLabel(report.source) }}</small>
          </div>
        </li>
      </ol>
    </section>

    <section class="panel log-panel log-events" data-testid="event-log">
      <h2>换手事件记录 <span class="log-count">{{ events.length }}</span></h2>
      <ol class="event-timeline">
        <li v-for="event in events" :key="event.id" :data-tone="event.tone" :data-testid="'event-' + event.kind">
          <span class="event-dot" aria-hidden="true" />
          <div><p>{{ event.text }}</p><small>{{ rowTime(event.at) }}</small></div>
        </li>
      </ol>
    </section>
  </div>
</template>

<style scoped>
.wall-logs-grid { display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); }
.log-panel { padding: 16px 18px; min-width: 0; }
.log-panel h2 { font-size: 17px; display: flex; align-items: center; gap: 8px; }
.log-count { font: 600 12px var(--code); background: var(--panel-strong); border: 1px solid var(--line); padding: 1px 8px; border-radius: 2px; color: var(--muted); }
.log-count.warn { color: var(--warn); }
.log-hint { font-size: 12.5px; margin-bottom: 10px; }
.log-empty { font-size: 13px; color: var(--muted); border: 1px dashed var(--line); padding: 10px 12px; }
.report-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; max-height: 300px; overflow: auto; }
.report-row { display: flex; gap: 10px; align-items: flex-start; border: 1px solid var(--line); background: var(--bg); padding: 9px 11px; }
.report-row.late { border-color: color-mix(in oklch, var(--warn) 40%, var(--line)); background: color-mix(in oklch, var(--warn) 6%, var(--panel)); }
.report-body { display: grid; gap: 2px; min-width: 0; }
.report-body strong { font-size: 13.5px; }
.report-body small { color: var(--muted); font-size: 12px; line-height: 1.5; }
.event-timeline { list-style: none; margin: 0; padding: 0; display: grid; gap: 0; max-height: 360px; overflow: auto; }
.event-timeline li { display: grid; grid-template-columns: 14px 1fr; gap: 8px; padding: 8px 0; border-bottom: 1px solid var(--line); }
.event-timeline li:last-child { border-bottom: 0; }
.event-dot { width: 9px; height: 9px; border-radius: 50%; margin-top: 6px; background: var(--muted); }
.event-timeline li[data-tone='good'] .event-dot { background: var(--good); }
.event-timeline li[data-tone='warn'] .event-dot { background: var(--warn); }
.event-timeline p { margin: 0; font-size: 13px; color: var(--fg); }
.event-timeline small { color: var(--muted); font-size: 11.5px; }
.log-events { grid-column: 1 / -1; }
</style>
