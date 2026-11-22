import { onMounted, onUnmounted, reactive, toRefs, watch } from 'vue'
import { filterKeys, readFilters, writeFilters, type FilterKey } from '../data/filter-state'

export function useCatalogFilters(keys: readonly FilterKey[] = filterKeys) {
  // Keep server output deterministic; restore the browser URL after hydration.
  const filters = reactive(readFilters('', keys))
  let pathname = ''
  let restoring = false
  function restore() {
    if (window.location.pathname !== pathname) return
    restoring = true
    Object.assign(filters, readFilters(window.location.search, keys))
    restoring = false
  }
  const stop = watch(filters, () => {
    if (!pathname || restoring || window.location.pathname !== pathname) return
    const href = writeFilters(window.location.href, filters, keys)
    const current = `${window.location.pathname}${window.location.search}${window.location.hash}`
    // Replace the current entry so typing never fills the Back history.
    if (href !== current) window.history.replaceState(window.history.state, '', href)
  }, { flush: 'sync' })
  onMounted(() => {
    pathname = window.location.pathname
    restore()
    window.addEventListener('popstate', restore)
  })
  onUnmounted(() => {
    stop()
    window.removeEventListener('popstate', restore)
  })
  function reset() { Object.assign(filters, readFilters('', keys)) }
  return { ...toRefs(filters), reset }
}
