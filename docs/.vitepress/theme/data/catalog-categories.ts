/** Preset categories for knowledge / cases editors and filters. */
export const CATALOG_CATEGORIES = [
  'GPU',
  'DPU',
  '网络',
  'Linux',
  '硬件',
  '存储',
  '驱动与固件',
  'BMC / 带外',
  '电源与散热',
  '性能调优',
  '监控告警',
  '集群调度',
  '容器与编排',
  '安全合规',
  '其他'
] as const

export type CatalogCategory = (typeof CATALOG_CATEGORIES)[number]

export function categoryTone(category: string): string {
  const key = category.trim().toLowerCase()
  if (!key) return 'tone-default'
  if (key.includes('gpu') || key.includes('cuda') || key.includes('nvidia')) return 'tone-gpu'
  if (key.includes('dpu') || key.includes('bluefield')) return 'tone-dpu'
  if (
    key.includes('网络')
    || key.includes('rdma')
    || key.includes('roce')
    || key.includes('network')
    || key.includes('ib')
    || key.includes('网卡')
  ) return 'tone-net'
  if (
    key.includes('linux')
    || key.includes('内核')
    || key.includes('kernel')
    || key.includes('容器')
    || key.includes('编排')
    || key.includes('调度')
  ) return 'tone-linux'
  if (
    key.includes('硬件')
    || key.includes('服务器')
    || key.includes('server')
    || key.includes('bmc')
    || key.includes('带外')
    || key.includes('电源')
    || key.includes('散热')
    || key.includes('存储')
    || key.includes('固件')
    || key.includes('驱动')
  ) return 'tone-hw'
  return 'tone-default'
}
