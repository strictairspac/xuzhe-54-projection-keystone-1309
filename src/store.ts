import { defineStore } from 'pinia'
import { shallowRef } from 'vue'
import { workspace } from './core/state'
import { wallSession } from './core/wallSession'

export const useWorkspace = defineStore('workspace', () => {
  const state = shallowRef(workspace.state())
  workspace.subscribe(() => { state.value = workspace.state() })
  return { state }
})

export const useWall = defineStore('wallHandoff', () => {
  const state = shallowRef(wallSession.state())
  wallSession.subscribe(() => { state.value = wallSession.state() })
  return { state }
})

export { workspace, wallSession }
