import { ref } from 'vue'
import { data as knowledgeArticles } from '../data/articles.data'
import { data as caseArticles } from '../data/cases.data'
import { apiFetch, normalizeApiBase, readOwnerSession } from '../data/site-api'

export type CatalogKind = 'knowledge' | 'cases' | 'commands'

/** Categories that currently have at least one article (per collection). */
const populated = ref<Record<CatalogKind, Set<string>>>({
  knowledge: new Set(),
  cases: new Set(),
  commands: new Set()
})

const watchers = new Set<() => void>()
let seeded = false
let hydrating: Promise<void> | null = null

function notify() {
  for (const run of watchers) run()
}

function categoriesFrom(articles: Array<{ category?: string }>): string[] {
  return [...new Set(articles.map(item => item.category?.trim()).filter(Boolean) as string[])]
}

/** Seed from markdown catalog so article pages do not flash every preset. */
export function seedPopulatedCategoriesFromContent() {
  if (seeded) return
  seeded = true
  populated.value = {
    knowledge: new Set(categoriesFrom(knowledgeArticles)),
    cases: new Set(categoriesFrom(caseArticles)),
    commands: new Set()
  }
  notify()
}

export function setPopulatedCategories(kind: CatalogKind, categories: Iterable<string>) {
  populated.value = {
    ...populated.value,
    [kind]: new Set([...categories].map(item => item.trim()).filter(Boolean))
  }
  notify()
}

export function rememberPopulatedCategory(kind: CatalogKind, category: string) {
  const value = category.trim()
  if (!value) return
  if (populated.value[kind].has(value)) return
  const next = new Set(populated.value[kind])
  next.add(value)
  populated.value = { ...populated.value, [kind]: next }
  notify()
}

export function getPopulatedCategories(kind: CatalogKind): Set<string> {
  return populated.value[kind]
}

export function onPopulatedCategoriesChange(run: () => void): () => void {
  watchers.add(run)
  return () => {
    watchers.delete(run)
  }
}

export function collectionFromPath(pathname: string, search = ''): CatalogKind | null {
  if (pathname.includes('/knowledge')) return 'knowledge'
  if (pathname.includes('/cases')) return 'cases'
  if (pathname.includes('/commands')) return 'commands'
  if (/\/read\/?$/.test(pathname)) {
    const collection = new URLSearchParams(search).get('collection')
    if (collection === 'knowledge' || collection === 'cases' || collection === 'commands') {
      return collection
    }
  }
  return null
}

/** Merge API-published posts into the sidebar presence set. */
export async function hydratePopulatedCategoriesFromApi(siteApi: unknown): Promise<void> {
  seedPopulatedCategoriesFromContent()
  const base = normalizeApiBase(siteApi)
  if (!base) return
  if (hydrating) return hydrating
  hydrating = (async () => {
    const owner = Boolean(readOwnerSession())
    for (const kind of ['knowledge', 'cases'] as const) {
      try {
        const data = await apiFetch<{ posts?: Array<{ category?: string }> }>(
          base,
          `/api/posts?collection=${kind}`,
          { owner }
        )
        const merged = new Set(populated.value[kind])
        for (const post of data.posts ?? []) {
          const category = post.category?.trim()
          if (category) merged.add(category)
        }
        populated.value = { ...populated.value, [kind]: merged }
      } catch {
        // Keep markdown seed when API is unavailable.
      }
    }
    notify()
  })().finally(() => {
    hydrating = null
  })
  return hydrating
}
