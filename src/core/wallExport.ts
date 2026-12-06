import { meta } from './workspace'
import { wallRecordSnapshot, type WallState } from '../domain/wallHandoff'

export function exportWallRecord(state: WallState) {
  const text = JSON.stringify({ workspace: meta.title, exportedAt: new Date().toISOString(), ...wallRecordSnapshot(state) }, null, 2)
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json;charset=utf-8' }))
  const anchor = Object.assign(document.createElement('a'), {
    href: url,
    download: meta.slug + '-wall-handoff-' + state.currentPageId + '.json',
  })
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
