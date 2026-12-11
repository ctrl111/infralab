import type { Component } from 'vue'
import {
  Activity,
  Boxes,
  CircuitBoard,
  Cpu,
  FileText,
  Gauge,
  HardDrive,
  Layers,
  Microchip,
  Network,
  Server,
  Shield,
  Terminal,
  Thermometer,
  Zap
} from '@lucide/vue'

/** Lucide icon for each catalog category (sidebar + editors). */
export function categoryIcon(category: string): Component {
  const key = category.trim().toLowerCase()
  if (!key) return FileText
  if (key.includes('gpu') || key.includes('cuda') || key.includes('nvidia')) return Cpu
  if (key.includes('dpu') || key.includes('bluefield')) return Layers
  if (
    key.includes('网络')
    || key.includes('rdma')
    || key.includes('roce')
    || key.includes('network')
    || key.includes('网卡')
  ) return Network
  if (
    key.includes('linux')
    || key.includes('内核')
    || key.includes('kernel')
    || key.includes('容器')
    || key.includes('编排')
  ) return Terminal
  if (key.includes('集群') || key.includes('调度')) return Boxes
  if (key.includes('存储')) return HardDrive
  if (key.includes('驱动') || key.includes('固件')) return CircuitBoard
  if (key.includes('bmc') || key.includes('带外')) return Microchip
  if (key.includes('电源') || key.includes('散热')) return key.includes('散热') ? Thermometer : Zap
  if (key.includes('性能') || key.includes('调优')) return Gauge
  if (key.includes('监控') || key.includes('告警')) return Activity
  if (key.includes('安全') || key.includes('合规')) return Shield
  if (key.includes('硬件') || key.includes('服务器') || key.includes('server')) return Server
  return FileText
}
