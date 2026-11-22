import { useData, withBase } from 'vitepress'

export function useWorkbenchLink() {
  const { theme } = useData()
  return (href: string) => withBase(`${theme.value.workspaceBase ?? ''}${href}`)
}
