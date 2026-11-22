export const collections = [
  { key: 'notes', title: '私密笔记', description: '零散想法、实验过程与尚未整理好的知识。' },
  { key: 'drafts', title: '文章草稿', description: '先把思路写下来，整理完成后再发布。' },
  { key: 'incidents', title: '故障复盘', description: '保留环境、排查过程和原始证据。' },
  { key: 'assets', title: '资产记录', description: '设备型号、版本与维护信息。' }
] as const
export type CollectionKey = typeof collections[number]['key']
export interface PrivateEntry {
  title: string
  url: string
  date: string
  collection: CollectionKey
}
export function isCollection(value: unknown): value is CollectionKey {
  return collections.some(collection => collection.key === value)
}
