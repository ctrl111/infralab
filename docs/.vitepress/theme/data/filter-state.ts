export interface CatalogFilters {
  q: string
  category: string
  tag: string
  sort: 'newest' | 'oldest'
}

export const filterKeys = ['q', 'category', 'tag', 'sort'] as const
export type FilterKey = typeof filterKeys[number]

export function readFilters(search: string, keys: readonly FilterKey[] = filterKeys): CatalogFilters {
  const params = new URLSearchParams(search)
  const read = (key: FilterKey) => keys.includes(key) ? params.get(key) ?? '' : ''
  return { q: read('q'), category: read('category'), tag: read('tag'), sort: read('sort') === 'oldest' ? 'oldest' : 'newest' }
}

export function writeFilters(href: string, filters: CatalogFilters, keys: readonly FilterKey[] = filterKeys): string {
  const url = new URL(href)
  for (const key of keys) {
    const value = filters[key]
    url.searchParams.delete(key)
    if (value && !(key === 'sort' && value === 'newest')) url.searchParams.set(key, value)
  }
  return `${url.pathname}${url.search}${url.hash}`
}
