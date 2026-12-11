import { onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vitepress'
import { useData } from 'vitepress'
import {
  collectionFromPath,
  getPopulatedCategories,
  hydratePopulatedCategoriesFromApi,
  onPopulatedCategoriesChange,
  seedPopulatedCategoriesFromContent
} from './useSidebarCatalogPresence'

/** VitePress isActive strips ?query, so /knowledge/?category=* all look active. */
function linkIsExactActive(href: string): boolean {
  let url: URL
  try {
    url = new URL(href, window.location.origin)
  } catch {
    return false
  }
  if (url.pathname !== window.location.pathname) return false
  const want = url.searchParams.get('category')
  const have = new URLSearchParams(window.location.search).get('category')
  if (want != null && want !== '') return want === have
  return !have
}

/** Hide preset category links until that category has at least one article. */
function linkShouldShow(href: string): boolean {
  let url: URL
  try {
    url = new URL(href, window.location.origin)
  } catch {
    return true
  }
  const category = url.searchParams.get('category')
  if (!category) return true
  const kind = collectionFromPath(url.pathname, url.search)
  if (!kind) return true
  const present = getPopulatedCategories(kind)
  if (present.has(category)) return true
  // Keep the currently selected filter visible so the URL does not orphan.
  const current = new URLSearchParams(window.location.search).get('category')
  return current === category && url.pathname === window.location.pathname
}

function syncSidebarExactActive() {
  if (typeof document === 'undefined') return
  const items = document.querySelectorAll<HTMLElement>('.VPSidebarItem.level-1.is-link')
  for (const item of items) {
    const link = item.querySelector<HTMLAnchorElement>(':scope > .item > .link')
    const href = link?.getAttribute('href')
    const show = Boolean(href && linkShouldShow(href))
    item.hidden = !show
    item.style.display = show ? '' : 'none'
    item.classList.toggle('is-exact-active', Boolean(show && href && linkIsExactActive(href)))
  }
}

export function useSidebarExactActive() {
  const { theme } = useData()
  let previousAfterRouteChange: ((href: string) => void | Promise<void>) | undefined
  let mo: MutationObserver | undefined
  let replaceState: History['replaceState'] | undefined
  let pushState: History['pushState'] | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  let stopPresence: (() => void) | undefined

  function schedule() {
    clearTimeout(timer)
    timer = setTimeout(syncSidebarExactActive, 0)
  }

  onMounted(() => {
    seedPopulatedCategoriesFromContent()
    syncSidebarExactActive()
    stopPresence = onPopulatedCategoriesChange(schedule)
    void hydratePopulatedCategoriesFromApi((theme.value as { siteApi?: string }).siteApi)
    window.addEventListener('popstate', schedule)

    const router = useRouter()
    previousAfterRouteChange = router.onAfterRouteChange
    router.onAfterRouteChange = async (href: string) => {
      await previousAfterRouteChange?.(href)
      schedule()
    }

    replaceState = history.replaceState.bind(history)
    pushState = history.pushState.bind(history)
    history.replaceState = (...args) => {
      replaceState!(...args)
      schedule()
    }
    history.pushState = (...args) => {
      pushState!(...args)
      schedule()
    }

    const sidebar = document.querySelector('.VPSidebar')
    if (sidebar) {
      mo = new MutationObserver(schedule)
      mo.observe(sidebar, { subtree: true, attributes: true, attributeFilter: ['class'] })
    }
  })

  onUnmounted(() => {
    clearTimeout(timer)
    stopPresence?.()
    window.removeEventListener('popstate', schedule)
    mo?.disconnect()
    if (replaceState) history.replaceState = replaceState
    if (pushState) history.pushState = pushState
    try {
      const router = useRouter()
      if (router.onAfterRouteChange) router.onAfterRouteChange = previousAfterRouteChange
    } catch {
      // Router may already be torn down.
    }
  })
}
