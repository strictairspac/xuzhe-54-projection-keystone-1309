<script setup lang="ts">
import { computed } from 'vue'
import { rowTime } from '../../core/workspace'
import { exportWallRecord } from '../../core/wallExport'
import { handoffComplete } from '../../domain/wallHandoff'
import { useWall } from '../../store'

const app = useWall()
const complete = computed(() => handoffComplete(app.state))
const session = computed(() => app.state.session)
const lateCount = computed(() => app.state.reports.filter(report => report.status === 'late').length)
const ackCount = computed(() => app.state.reports.filter(report => report.status === 'ack').length)
</script>

<template>
  <section class="panel wall-cert" data-testid="wall-handoff-cert">
    <div class="actions">
      <h2>双窗书名换手凭证</h2>
      <StatusPill :tone="complete ? 'good' : 'neutral'" data-testid="wall-cert-status">
        {{ complete ? '两窗已回报本页新分工 · 换手完成' : '换手尚未完成' }}
      </StatusPill>
    </div>
    <p>试校页面的左右放映窗口按各自实测四角拼墙，书名由左窗交右窗的节拍、两窗回报与晚到旧页留档均保存在本站浏览器存储。</p>
    <dl class="wall-cert-facts">
      <div><dt>当前书页</dt><dd data-testid="wall-cert-page">{{ app.state.pages.find(page => page.id === app.state.currentPageId)?.label }}</dd></div>
      <div><dt>换手顺序</dt><dd>{{ session.order === 'retire-first' ? '先撤左窗 · 再启右窗（一拍空白）' : '先启右窗 · 后撤左窗（一拍重影）' }}</dd></div>
      <div><dt>新分工回报</dt><dd data-testid="wall-cert-acks">{{ ackCount }} 条（左 {{ session.acks.L ? '✓' : '—' }} / 右 {{ session.acks.R ? '✓' : '—' }}）</dd></div>
      <div><dt>晚到旧页留档</dt><dd data-testid="wall-cert-late">{{ lateCount }} 条</dd></div>
      <div v-if="session.completedAt"><dt>完成时间</dt><dd>{{ rowTime(session.completedAt) }}</dd></div>
    </dl>
    <div class="actions action-row">
      <RouterLink class="app-link" to="/workbench">前往试校页面查看节拍</RouterLink>
      <AppButton secondary :disabled="!app.state.reports.length && !session.beats.length" data-testid="export-wall-cert" @click="exportWallRecord(app.state)">导出双窗换手记录 JSON</AppButton>
    </div>
  </section>
</template>

<style scoped>
.wall-cert { margin-top: 20px; }
.wall-cert h2 { margin-bottom: 0; }
.wall-cert > p { font-size: 13.5px; margin: 10px 0 14px; max-width: 80ch; }
.wall-cert-facts { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px 22px; margin: 0 0 6px; }
.wall-cert-facts > div { display: grid; grid-template-columns: 96px 1fr; gap: 10px; border-top: 1px solid var(--line); padding-top: 8px; }
.wall-cert-facts dt { font-size: 12.5px; color: var(--muted); }
.wall-cert-facts dd { margin: 0; font-size: 13.5px; font-weight: 600; }
</style>
