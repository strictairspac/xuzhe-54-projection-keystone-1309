<script setup lang="ts">
import { computed } from 'vue'
import { MACHINES, type WindowId } from '../../domain/wallHandoff'
import { useWall, wallSession } from '../../store'

const props = defineProps<{ id: WindowId }>()
const app = useWall()
const runtime = computed(() => app.state.windows[props.id])
const machine = computed(() => MACHINES[props.id])

const divisionLabel = computed(() => runtime.value.rev === 0 ? '旧分工 · 书名归左窗' : '新分工 · 书名归右窗')
const titleLabel = computed(() => !runtime.value.online ? '窗口已中断' : runtime.value.titleOn ? '本拍在重叠带出书名' : '本拍不在重叠带出书名')
</script>

<template>
  <section class="window-card panel" :class="['window-card-' + id, { 'is-offline': !runtime.online }]"
    :data-testid="'window-card-' + id" :data-online="runtime.online">
    <header class="window-card-head">
      <div>
        <h3>{{ machine.name }}</h3>
        <p class="window-meta">实测四角分画 · 墙面坐标 cm</p>
      </div>
      <StatusPill :tone="runtime.online ? 'good' : 'warn'" :data-testid="'window-status-' + id">
        {{ runtime.online ? '在线出画' : '已中断' }}
      </StatusPill>
    </header>

    <dl class="window-facts">
      <div><dt>当前书页</dt><dd :data-testid="'window-page-' + id">{{ app.state.pages.find(p => p.id === runtime.pageId)?.label ?? runtime.pageId }}</dd></div>
      <div><dt>当前分工</dt><dd :data-testid="'window-division-' + id">{{ divisionLabel }}</dd></div>
      <div><dt>书名输出</dt><dd :data-title-on="runtime.titleOn && runtime.online" :data-testid="'window-title-state-' + id">{{ titleLabel }}</dd></div>
      <div><dt>本页回报</dt>
        <dd :data-testid="'window-ack-' + id">
          <StatusPill v-if="app.state.session.acks[id]?.pageId === app.state.session.pageId && app.state.session.acks[id]?.rev === 1" tone="good">已回报本页新分工</StatusPill>
          <StatusPill v-else-if="app.state.session.acks[id]">已回报旧版本</StatusPill>
          <StatusPill v-else tone="neutral">尚未回报新分工</StatusPill>
        </dd>
      </div>
    </dl>

    <ol class="corner-list" :data-testid="'corners-' + id">
      <li v-for="(point, index) in machine.corners" :key="index" :data-testid="'corner-text-' + id + '-' + index">
        <span class="corner-name">{{ ['左上', '右上', '右下', '左下'][index] }}</span>
        <span class="corner-coord">({{ point[0] }}, {{ point[1] }})</span>
      </li>
    </ol>

    <div class="window-actions">
      <AppButton v-if="runtime.online" secondary :data-testid="'interrupt-' + id" @click="wallSession.interrupt(id)">中断{{ machine.short }}</AppButton>
      <AppButton v-else primary :data-testid="'reopen-' + id" @click="wallSession.reopen(id)">重开{{ machine.short }} · 恢复当前书页</AppButton>
    </div>
  </section>
</template>

<style scoped>
.window-card { display: flex; flex-direction: column; gap: 12px; padding: 16px 18px; }
.window-card-head { display: flex; justify-content: space-between; align-items: start; gap: 10px; }
.window-card-head h3 { font-size: 17px; margin-bottom: 2px; }
.window-meta { margin: 0; font-size: 12px; }
.window-facts { margin: 0; display: grid; gap: 8px; }
.window-facts > div { display: grid; grid-template-columns: 76px 1fr; gap: 10px; align-items: center; }
.window-facts dt { font-size: 12.5px; color: var(--muted); }
.window-facts dd { margin: 0; font-size: 13.5px; font-weight: 600; min-width: 0; }
.corner-list { list-style: none; margin: 0; padding: 10px 0 0; border-top: 1px solid var(--line); display: grid; grid-template-columns: 1fr 1fr; gap: 6px 12px; }
.corner-list li { display: flex; justify-content: space-between; gap: 8px; font-size: 12.5px; background: var(--bg); border: 1px solid var(--line); padding: 5px 9px; }
.corner-name { color: var(--muted); }
.corner-coord { font-family: var(--code); font-weight: 600; }
.window-actions { margin-top: auto; display: flex; gap: 10px; }
.window-card.is-offline { border-color: var(--warn); border-style: dashed; }
</style>
