import { onMounted, onUnmounted, reactive, toRefs, watch } from 'vue'
import { useRouter } from 'vitepress'
import { filterKeys, readFilters, writeFilters, type FilterKey } from '../data/filter-state'

export function useCatalogFilters(keys: readonly FilterKey[] = filterKeys) {
  // Keep server output deterministic; restore the browser URL after hydration.
  const filters = reactive(readFilters('', keys))
  let pathname = ''
  let restoring = false
  let lastSearch = ''
  let previousAfterRouteChange: ((href: string) => void | Promise<void>) | undefined

  function restore() {
    if (typeof window === 'undefined') return
    if (window.location.pathname !== pathname) return
    const search = window.location.search
    restoring = true
    Object.assign(filters, readFilters(search, keys))
    lastSearch = search
    restoring = false
  }

  const stop = watch(filters, () => {
    if (!pathname || restoring || typeof window === 'undefined') return
    if (window.location.pathname !== pathname) return
    const href = writeFilters(window.location.href, filters, keys)
    const current = `${window.location.pathname}${window.location.search}${window.location.hash}`
    // Replace the current entry so typing never fills the Back history.
    if (href !== current) window.history.replaceState(window.history.state, '', href)
    lastSearch = window.location.search
  }, { flush: 'sync' })

  onMounted(() => {
    pathname = window.location.pathname
    restore()
    window.addEventListener('popstate', restore)

    // Sidebar category links reuse /knowledge/ with different ?category=;
    // sync filters after VitePress client navigations.
    const router = useRouter()
    previousAfterRouteChange = router.onAfterRouteChange
    router.onAfterRouteChange = async (href: string) => {
      await previousAfterRouteChange?.(href)
      if (window.location.pathname !== pathname) return
      if (window.location.search === lastSearch) return
      restore()
    }
  })

  onUnmounted(() => {
    stop()
    window.removeEventListener('popstate', restore)
    try {
      const router = useRouter()
      if (router.onAfterRouteChange) {
        router.onAfterRouteChange = previousAfterRouteChange
      }
    } catch {
      // Router may already be torn down.
    }
  })

  function reset() { Object.assign(filters, readFilters('', keys)) }
  return { ...toRefs(filters), reset }
}
