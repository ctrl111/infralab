import { commands as legacyCommands } from './commands'

export type CommandKind = 'single' | 'group' | 'workflow' | 'template'
export type RiskLevel = 'readonly' | 'routine' | 'mutate' | 'danger'
export type QuickFilter = 'all' | 'favorites' | 'recent' | 'frequent'
export type CommandSort = 'newest' | 'name' | 'category' | 'recent' | 'frequent'
export type CommandView = 'list' | 'detail' | 'editor'

export interface StepExpectedOutput {
  text?: string
  images?: string[]
}

export interface CommandGroupStep {
  id: string
  note?: string
  /** Optional local override of the referenced command title */
  title?: string
  /** Optional local override of the referenced command text */
  command?: string
  /** Optional per-step expected output sample */
  expected?: StepExpectedOutput
}

export interface WorkflowStep {
  title: string
  note?: string
  command?: string
  expected?: StepExpectedOutput
}

export interface CommandRecord {
  id: string
  kind: CommandKind
  title: string
  category: string
  tags: string[]
  risk: RiskLevel
  command?: string
  /** @deprecated prefer steps */
  commandIds?: string[]
  steps?: CommandGroupStep[]
  workflowSteps?: WorkflowStep[]
  description?: string
  params?: string
  expected?: string
  /** Optional images for the command-level expected output sample */
  expectedImages?: string[]
  notes?: string
  requirement?: string
  duration?: string
  updatedAt?: string
  createdAt?: string
  /** Seed / demo use count shown before local tracking exists */
  demoUseCount?: number
  private?: boolean
  source?: 'seed' | 'remote'
}

export interface UsageEntry {
  count: number
  lastUsed: number
  hits: number[]
}

export interface CommandPrefs {
  favorites: string[]
  recent: string[]
  usage: Record<string, UsageEntry>
}

const PREFS_KEY = 'infralab-cmd-prefs'
const WEEK_MS = 7 * 24 * 60 * 60 * 1000
const FREQUENT_MIN = 3

export const COMMAND_CATEGORIES = [
  'GPU / NVIDIA',
  'DPU / BlueField',
  'IB / RDMA',
  'BMC / IPMI',
  'CPU / 内存',
  'PCIe / NVLink',
  '网络管理',
  'Linux 基础',
  '性能测试',
  '固件与驱动',
  '磁盘与存储'
] as const

export const KIND_LABELS: Record<CommandKind, string> = {
  single: '单条命令',
  group: '命令组',
  workflow: '操作流程',
  template: '参数模板'
}

export const RISK_LABELS: Record<RiskLevel, string> = {
  readonly: '只读查询',
  routine: '常规操作',
  mutate: '配置修改',
  danger: '高风险'
}

export function normalizeCategory(raw: string): string {
  const key = raw.trim()
  if (!key) return 'Linux 基础'
  if (/gpu|nvidia/i.test(key)) return 'GPU / NVIDIA'
  if (/bluefield|bf3|dpu/i.test(key)) return 'DPU / BlueField'
  if (/rdma|ib\b|roce|infiniband|doca|ofed/i.test(key)) return 'IB / RDMA'
  if (/bmc|ipmi/i.test(key)) return 'BMC / IPMI'
  if (/cpu|内存|memory/i.test(key)) return 'CPU / 内存'
  if (/nvlink|pcie/i.test(key)) return 'PCIe / NVLink'
  if (/网络|network|网卡/i.test(key)) return '网络管理'
  if (/perf|性能|带宽|latency/i.test(key)) return '性能测试'
  if (/固件|驱动|firmware|driver/i.test(key)) return '固件与驱动'
  if (/磁盘|存储|disk|nvme|ssd/i.test(key)) return '磁盘与存储'
  if (/linux|kernel|journal|基础/i.test(key)) return 'Linux 基础'
  if (key === 'DPU 与 PCIe' || key === 'PCIe') return 'PCIe / NVLink'
  if (key === '网络') return '网络管理'
  if (key === 'Linux' || key === 'DPU / BF3') {
    return key === 'Linux' ? 'Linux 基础' : 'DPU / BlueField'
  }
  return key
}

function stepsFromIds(ids: string[], notes: Record<string, string> = {}): CommandGroupStep[] {
  return ids.map(id => ({ id, note: notes[id] || undefined }))
}

export function getGroupSteps(record: CommandRecord): CommandGroupStep[] {
  if (record.steps?.length) return record.steps
  if (record.commandIds?.length) return stepsFromIds(record.commandIds)
  return []
}

export function getWorkflowSteps(record: CommandRecord): WorkflowStep[] {
  return record.workflowSteps?.length ? record.workflowSteps : []
}

function parseRisk(raw: string): RiskLevel {
  if (raw === 'routine' || raw === 'mutate' || raw === 'danger') return raw
  return 'readonly'
}

function parseKind(raw: string): CommandKind {
  if (raw === 'group' || raw === 'workflow' || raw === 'template') return raw
  return 'single'
}

const seedExtras: Record<string, Partial<CommandRecord>> = {
  'gpu-list': {
    tags: ['GPU', 'NVIDIA', '设备枚举'],
    expected: '列出本机 GPU UUID，例如 GPU-xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx',
    notes: '需要已安装并正常工作的 NVIDIA 驱动。',
    demoUseCount: 42,
    updatedAt: '2026-12-05T09:10:00',
    createdAt: '2026-11-01T10:00:00'
  },
  'gpu-details': {
    title: '查看 GPU 详细状态',
    tags: ['GPU', 'NVIDIA', '状态查询', '硬件信息'],
    description: '用 nvidia-smi 查看 GPU 详细状态，适合巡检与基线比对。',
    expected: '输出含 Driver Version、GPU 温度、功耗、进程列表等字段。',
    notes: '输出较长，建议配合 grep 或重定向到文件。',
    demoUseCount: 87,
    updatedAt: '2026-12-06T10:24:00',
    createdAt: '2026-10-20T10:00:00'
  },
  pcie: {
    tags: ['PCIe', '枚举', '硬件'],
    expected: 'lspci 中可见 GPU / NIC / DPU 等设备及 Vendor:Device ID。',
    notes: '需要 pciutils；枚举结果不能单独判断设备整体健康。',
    demoUseCount: 21,
    updatedAt: '2026-12-03T11:00:00',
    createdAt: '2026-11-10T10:00:00'
  },
  network: {
    tags: ['网络', '链路', '网卡'],
    expected: '接口名、状态（UP/DOWN）、MAC 以简洁表格呈现。',
    notes: '需要 iproute2。',
    demoUseCount: 35,
    updatedAt: '2026-12-04T15:40:00',
    createdAt: '2026-11-12T10:00:00'
  },
  kernel: {
    tags: ['Linux', '内核', '日志'],
    expected: '本次启动以来的内核消息按时间顺序输出。',
    notes: '适用于 systemd journal；读取权限由系统配置决定。',
    demoUseCount: 18,
    updatedAt: '2026-12-02T08:20:00',
    createdAt: '2026-11-15T10:00:00'
  }
}

const TOPO_EXPECTED = `        GPU0  GPU1  GPU2  GPU3  CPU Affinity
 GPU0     X    NV18  NV18  NV18  0-23
 GPU1   NV18     X   NV18  NV18  0-23
 GPU2   NV18  NV18     X   NV18  24-47
 GPU3   NV18  NV18  NV18     X   24-47`

export const seedCommands: CommandRecord[] = [
  {
    id: 'gpu-topo',
    kind: 'single',
    title: '查看 GPU 拓扑结构',
    category: 'GPU / NVIDIA',
    tags: ['拓扑', 'NVLink', 'H200', 'B300'],
    risk: 'readonly',
    command: 'nvidia-smi topo -m',
    description: '查看 GPU 之间的 PCIe / NVLink 连接拓扑，用于确认多卡互联是否符合预期。',
    expected: TOPO_EXPECTED,
    notes: '需已安装 NVIDIA 驱动；H200 / B300 等机型需硬件支持对应 NVLink 带宽。',
    requirement: '需要已安装并正常工作的 NVIDIA 驱动。',
    demoUseCount: 268,
    updatedAt: '2026-12-06T18:00:00',
    createdAt: '2026-10-15T10:00:00',
    source: 'seed'
  },
  ...legacyCommands.map(item => {
    const extra = seedExtras[item.id] || {}
    return {
      id: item.id,
      kind: 'single' as const,
      title: extra.title || item.title,
      category: normalizeCategory(item.category),
      tags: extra.tags || [item.category, item.guide].filter(Boolean),
      risk: 'readonly' as const,
      command: item.command,
      description: extra.description || item.description,
      requirement: item.requirement,
      params: '',
      notes: extra.notes || '',
      expected: extra.expected || '',
      demoUseCount: extra.demoUseCount,
      updatedAt: extra.updatedAt,
      createdAt: extra.createdAt,
      source: 'seed' as const
    }
  }),
  {
    id: 'gpu-query-mem',
    kind: 'single',
    title: '查询 GPU 显存占用',
    category: 'GPU / NVIDIA',
    tags: ['GPU', 'NVIDIA', '显存', '监控'],
    risk: 'readonly',
    command: 'nvidia-smi --query-gpu=memory.total,memory.used,memory.free --format=csv',
    description: '按 CSV 输出各卡总显存、已用与空闲，便于脚本汇总。',
    expected: 'memory.total [MiB], memory.used [MiB], memory.free [MiB]',
    notes: '适合写入监控脚本；单位为 MiB。',
    demoUseCount: 56,
    updatedAt: '2026-12-05T11:05:00',
    createdAt: '2026-12-01T10:00:00',
    source: 'seed'
  },
  {
    id: 'gpu-proc',
    kind: 'single',
    title: '查找 NVIDIA 相关进程',
    category: 'GPU / NVIDIA',
    tags: ['GPU', '进程', '排查'],
    risk: 'readonly',
    command: 'ps -ef | grep -i nvidia',
    description: '快速定位与 NVIDIA 驱动 / 运行时相关的进程。',
    expected: '列出 nvidia-smi、Xorg、训练框架等进程行。',
    notes: 'grep 自身也会出现在结果中，可忽略。',
    demoUseCount: 29,
    updatedAt: '2026-12-04T16:12:00',
    createdAt: '2026-12-02T10:00:00',
    source: 'seed'
  },
  {
    id: 'gpu-temp',
    kind: 'single',
    title: '查询 GPU 温度',
    category: 'GPU / NVIDIA',
    tags: ['健康检查', '温度', 'DCGM'],
    risk: 'readonly',
    command: 'nvidia-smi --query-gpu=temperature.gpu --format=csv,noheader',
    description: '快速读取各卡当前温度。',
    expected: '每行一个温度数值（摄氏度）。',
    notes: '持续高温需结合功耗与风扇策略排查。',
    demoUseCount: 41,
    updatedAt: '2026-12-05T12:00:00',
    createdAt: '2026-11-28T10:00:00',
    source: 'seed'
  },
  {
    id: 'doca-dpkg',
    kind: 'single',
    title: '检查 DOCA-OFED 已装包',
    category: 'IB / RDMA',
    tags: ['DOCA', 'OFED', '驱动检查'],
    risk: 'readonly',
    command: 'dpkg -l | grep doca-ofed',
    description: '确认 DOCA-OFED 相关 deb 包是否已安装。',
    expected: '列出 doca-ofed 相关包及版本号。',
    notes: 'Debian/Ubuntu 系；RHEL 请改用 rpm -qa。',
    demoUseCount: 33,
    updatedAt: '2026-12-06T09:00:00',
    createdAt: '2026-11-18T10:00:00',
    source: 'seed'
  },
  {
    id: 'doca-ofed-info',
    kind: 'single',
    title: '查看 OFED 版本信息',
    category: 'IB / RDMA',
    tags: ['DOCA', 'OFED', '版本'],
    risk: 'readonly',
    command: 'ofed_info -s',
    description: '输出当前 OFED / MLNX_OFED 版本摘要。',
    expected: '显示 MLNX_OFED_LINUX-x.x-x.x.x 版本字符串。',
    notes: '需已安装 ofed_info 工具。',
    demoUseCount: 28,
    updatedAt: '2026-12-06T09:05:00',
    createdAt: '2026-11-18T10:00:00',
    source: 'seed'
  },
  {
    id: 'ibstat-check',
    kind: 'single',
    title: '检查 IB 端口状态',
    category: 'IB / RDMA',
    tags: ['IB', 'RDMA', '端口'],
    risk: 'readonly',
    command: 'ibstat',
    description: '查看 InfiniBand HCA 与端口状态。',
    expected: 'State: Active，Physical state: LinkUp。',
    notes: '无 IB 设备时命令可能报错，属正常。',
    demoUseCount: 47,
    updatedAt: '2026-12-06T09:10:00',
    createdAt: '2026-11-18T10:00:00',
    source: 'seed'
  },
  {
    id: 'ibdev2netdev',
    kind: 'single',
    title: '映射 IB 设备到网卡',
    category: 'IB / RDMA',
    tags: ['IB', '网卡', '映射'],
    risk: 'readonly',
    command: 'ibdev2netdev',
    description: '查看 RDMA 设备与 netdev 对应关系。',
    expected: 'mlx5_0 port 1 ==> eth0 (Up) 等形式。',
    notes: '用于确认 RoCE / IB 口是否绑定正确。',
    demoUseCount: 22,
    updatedAt: '2026-12-06T09:12:00',
    createdAt: '2026-11-18T10:00:00',
    source: 'seed'
  },
  {
    id: 'rdma-link',
    kind: 'single',
    title: '查看 RDMA 链路',
    category: 'IB / RDMA',
    tags: ['RDMA', '链路'],
    risk: 'readonly',
    command: 'rdma link show',
    description: '列出 RDMA 链路与状态。',
    expected: 'link mlx5_0/1 state ACTIVE physical_state LINK_UP',
    notes: '需要 iproute2 的 rdma 子命令。',
    demoUseCount: 18,
    updatedAt: '2026-12-06T09:15:00',
    createdAt: '2026-11-18T10:00:00',
    source: 'seed'
  },
  {
    id: 'group-gpu-health',
    kind: 'group',
    title: 'GPU 快速健康检查',
    category: 'GPU / NVIDIA',
    tags: ['健康检查', 'DCGM', 'NCCL'],
    risk: 'routine',
    steps: [
      { id: 'gpu-list', note: '设备状态' },
      { id: 'gpu-temp', note: '温度' },
      { id: 'gpu-query-mem', note: '显存' },
      { id: 'gpu-topo', note: '拓扑' },
      { id: 'gpu-proc', note: '错误日志 / 进程' }
    ],
    commandIds: ['gpu-list', 'gpu-temp', 'gpu-query-mem', 'gpu-topo', 'gpu-proc'],
    description: '包含 5 条命令：设备状态、温度、显存、拓扑、错误日志。',
    expected: '设备可枚举，温度正常，显存与拓扑可读，无异常驱动进程。',
    notes: '建议在维护窗口外以只读方式执行。',
    updatedAt: '2026-12-05T14:32:00',
    createdAt: '2026-11-20T10:00:00',
    demoUseCount: 64,
    source: 'seed'
  },
  {
    id: 'group-doca-ofed',
    kind: 'group',
    title: 'DOCA-OFED 安装后检查',
    category: 'IB / RDMA',
    tags: ['DOCA', 'OFED', '驱动检查'],
    risk: 'readonly',
    steps: [
      { id: 'doca-dpkg', note: '确认 deb 包已安装' },
      { id: 'doca-ofed-info', note: '核对 OFED 版本' },
      { id: 'ibstat-check', note: '检查 IB 端口' },
      { id: 'ibdev2netdev', note: '设备与网卡映射' },
      { id: 'rdma-link', note: 'RDMA 链路状态' }
    ],
    commandIds: ['doca-dpkg', 'doca-ofed-info', 'ibstat-check', 'ibdev2netdev', 'rdma-link'],
    description: '安装 DOCA-OFED 后用于验证驱动、端口与 RDMA 链路是否就绪。',
    expected: 'ibstat: 端口 Active / LinkUp；rdma link 为 ACTIVE；包版本与预期一致。',
    notes: '安装后可能需要重启；不同发行版命令细节可能略有差异。',
    updatedAt: '2026-12-06T10:00:00',
    createdAt: '2026-11-25T10:00:00',
    demoUseCount: 38,
    source: 'seed'
  },
  {
    id: 'group-pcie-net',
    kind: 'group',
    title: 'PCIe 与网络链路初筛',
    category: '网络管理',
    tags: ['PCIe', '网络', '链路', '巡检'],
    risk: 'readonly',
    steps: [
      { id: 'pcie', note: '枚举相关 PCIe 设备' },
      { id: 'network', note: '检查网卡链路状态' }
    ],
    commandIds: ['pcie', 'network'],
    description: '先看 PCIe 枚举，再看网卡链路状态，适合机房上架初筛。',
    expected: '相关设备在 lspci / ip link 中可见且状态合理。',
    updatedAt: '2026-12-03T13:20:00',
    createdAt: '2026-11-22T10:00:00',
    demoUseCount: 19,
    source: 'seed'
  },
  {
    id: 'wf-bf3-drop',
    kind: 'workflow',
    title: 'BF3 掉卡故障排查流程',
    category: 'DPU / BlueField',
    tags: ['BlueField', 'PCIe', '掉卡'],
    risk: 'danger',
    description: '共 8 个步骤：设备枚举 -> 驱动状态 -> RShim -> DPU OS -> 网络 -> 日志分析。',
    duration: '30-60 分钟',
    workflowSteps: [
      { title: '设备枚举', note: 'lspci 确认 BF3 是否仍可见', command: 'lspci | grep -i mellanox' },
      { title: '驱动状态', note: '检查 mlx5 / bluefield 相关模块', command: 'lsmod | grep -E "mlx5|bf"' },
      { title: 'RShim', note: '确认 rshim 设备与日志', command: 'ls /dev/rshim* 2>/dev/null; dmesg | grep -i rshim | tail' },
      { title: 'DPU OS', note: '通过 rshim 控制台检查 DPU 系统' },
      { title: '网络', note: '检查 host 侧与 DPU 侧链路' },
      { title: 'PCIe 复位', note: '必要时尝试热复位（高风险）' },
      { title: '固件核对', note: '比对 BF 固件与主机驱动版本' },
      { title: '日志分析', note: '汇总 dmesg / journal 关键事件' }
    ],
    notes: '涉及复位与固件操作，请在维护窗口执行并保留现场日志。',
    updatedAt: '2026-12-05T16:00:00',
    createdAt: '2026-12-01T10:00:00',
    demoUseCount: 15,
    source: 'seed'
  },
  {
    id: 'wf-gpu-driver',
    kind: 'workflow',
    title: 'GPU 驱动升级操作流程',
    category: '固件与驱动',
    tags: ['GPU', 'NVIDIA', '驱动升级', '运维'],
    risk: 'mutate',
    description: 'Linux 环境下 NVIDIA 驱动升级的标准操作流程，覆盖环境检查到回滚预案。',
    duration: '15-30 分钟',
    workflowSteps: [
      { title: '环境检查', note: '确认内核、驱动与业务窗口' },
      { title: '卸载旧驱动', note: '停服后卸载现有驱动' },
      { title: '安装新驱动', note: '按厂商文档安装目标版本' },
      { title: '验证与回归', note: 'nvidia-smi 与业务冒烟' },
      { title: '异常回滚', note: '必要时回退到上一版本' }
    ],
    notes: '变更类操作，请在维护窗口执行并保留回滚包。',
    updatedAt: '2026-12-04T09:20:00',
    createdAt: '2026-12-03T10:00:00',
    demoUseCount: 12,
    source: 'seed'
  },
  {
    id: 'tpl-nic-ip',
    kind: 'template',
    title: '设置网卡 IP 地址',
    category: '网络管理',
    tags: ['IP', 'DHCP', '静态 IP'],
    risk: 'mutate',
    command: 'ip addr add {{ip}}/{{prefix}} dev {{iface}} && ip link set {{iface}} up',
    params: 'iface: 网卡名称（如 eth0）\nip: IPv4 地址\nprefix: 掩码位数（如 24）',
    description: '输入网卡名称、IP 地址等参数，自动生成配置命令。',
    expected: 'ip -br addr 中可见新地址，链路为 UP。',
    notes: '会改变网络配置；生产环境请先确认不会打断管理通道。',
    demoUseCount: 44,
    updatedAt: '2026-12-04T18:00:00',
    createdAt: '2026-11-08T10:00:00',
    source: 'seed'
  }
]

export function extractCodeFence(body: string): string {
  const match = body.match(/```(?:[\w-]+)?\s*\n([\s\S]*?)```/)
  return match?.[1]?.trim() || ''
}

function parseExpectedOutput(raw: unknown): StepExpectedOutput | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const row = raw as Record<string, unknown>
  const text = String(row.text || '').trim()
  const images = Array.isArray(row.images)
    ? row.images.map(item => String(item || '').trim()).filter(Boolean).slice(0, 6)
    : []
  if (!text && !images.length) return undefined
  return {
    ...(text ? { text } : {}),
    ...(images.length ? { images } : {})
  }
}

function parseSteps(extra: Record<string, unknown>): CommandGroupStep[] {
  if (Array.isArray(extra.steps)) {
    const out: CommandGroupStep[] = []
    for (const item of extra.steps) {
      if (!item || typeof item !== 'object') continue
      const row = item as Record<string, unknown>
      const id = String(row.id || '').trim()
      if (!id) continue
      const note = String(row.note || '').trim()
      const title = String(row.title || '').trim()
      const command = String(row.command || '').trim()
      const expected = parseExpectedOutput(row.expected)
      out.push({
        id,
        ...(note ? { note } : {}),
        ...(title ? { title } : {}),
        ...(command ? { command } : {}),
        ...(expected ? { expected } : {})
      })
    }
    return out
  }
  if (Array.isArray(extra.commandIds)) {
    return stepsFromIds(extra.commandIds.map(item => String(item)).filter(Boolean))
  }
  return []
}

function parseWorkflowSteps(extra: Record<string, unknown>): WorkflowStep[] {
  if (!Array.isArray(extra.workflowSteps)) return []
  const out: WorkflowStep[] = []
  for (const item of extra.workflowSteps) {
    if (!item || typeof item !== 'object') continue
    const row = item as Record<string, unknown>
    const title = String(row.title || '').trim()
    if (!title) continue
    const note = String(row.note || '').trim()
    const command = String(row.command || '').trim()
    const expected = parseExpectedOutput(row.expected)
    out.push({
      title,
      ...(note ? { note } : {}),
      ...(command ? { command } : {}),
      ...(expected ? { expected } : {})
    })
  }
  return out
}

export function mapRemotePost(post: {
  slug: string
  title: string
  description?: string
  category?: string
  tags?: string[]
  body?: string
  private?: boolean
  date?: string
  extra?: Record<string, unknown>
}): CommandRecord | null {
  const extra = post.extra || {}
  const kind = parseKind(String(extra.kind || 'single'))
  const command = String(extra.command || extractCodeFence(post.body || '') || '')
  const steps = parseSteps(extra)
  const workflowSteps = parseWorkflowSteps(extra)
  const commandIds = steps.map(step => step.id)

  const lockedPrivate = post.private === true && !command && !steps.length && !workflowSteps.length
  if (!lockedPrivate) {
    if (kind === 'group' && !steps.length) return null
    if (kind === 'workflow' && !workflowSteps.length) return null
    if ((kind === 'single' || kind === 'template') && !command) return null
  }

  const risk = parseRisk(String(extra.risk || 'readonly'))
  const tagsFromExtra = Array.isArray(extra.tags) ? extra.tags.map(item => String(item)) : []
  const tags = [...new Set([...(post.tags || []), ...tagsFromExtra].map(item => item.trim()).filter(Boolean))]
  const stamp = String(extra.updatedAt || post.date || '').trim()
  const resolvedKind = lockedPrivate ? 'single' : kind

  return {
    id: post.slug,
    kind: resolvedKind,
    title: post.title,
    category: normalizeCategory(post.category || String(extra.category || 'Linux 基础')),
    tags,
    risk,
    command: resolvedKind === 'single' || resolvedKind === 'template' ? command || undefined : undefined,
    commandIds: resolvedKind === 'group' ? commandIds : undefined,
    steps: resolvedKind === 'group' ? steps : undefined,
    workflowSteps: resolvedKind === 'workflow' ? workflowSteps : undefined,
    description: post.description || String(extra.description || ''),
    params: String(extra.params || ''),
    expected: lockedPrivate ? '' : String(extra.expected || ''),
    expectedImages: lockedPrivate
      ? undefined
      : Array.isArray(extra.expectedImages)
        ? extra.expectedImages.map(item => String(item || '').trim()).filter(Boolean).slice(0, 6)
        : undefined,
    notes: lockedPrivate ? '' : String(extra.notes || ''),
    requirement: String(extra.requirement || ''),
    duration: String(extra.duration || ''),
    updatedAt: stamp || undefined,
    createdAt: String(extra.createdAt || post.date || '') || undefined,
    private: post.private === true,
    source: 'remote'
  }
}

export function mergeCommandRecords(seed: CommandRecord[], remote: CommandRecord[]): CommandRecord[] {
  const map = new Map<string, CommandRecord>()
  for (const item of seed) map.set(item.id, item)
  for (const item of remote) map.set(item.id, item)
  return [...map.values()]
}

function withinWeek(ts: number, now = Date.now()): boolean {
  return now - ts <= WEEK_MS
}

export function getUsage(prefs: CommandPrefs, id: string): UsageEntry {
  return prefs.usage[id] || { count: 0, lastUsed: 0, hits: [] }
}

export function getUseCount(item: CommandRecord, prefs: CommandPrefs): number {
  return getUsage(prefs, item.id).count || 0
}

export function getWeekHits(prefs: CommandPrefs, id: string, now = Date.now()): number {
  const entry = getUsage(prefs, id)
  return entry.hits.filter(ts => withinWeek(ts, now)).length
}

export function isFrequent(item: CommandRecord, prefs: CommandPrefs, now = Date.now()): boolean {
  return getWeekHits(prefs, item.id, now) >= FREQUENT_MIN
}

export function formatLastUsed(item: CommandRecord, prefs: CommandPrefs, now = Date.now()): string {
  const local = getUsage(prefs, item.id)
  const ts = local.lastUsed || (item.updatedAt ? Date.parse(item.updatedAt) : 0)
  if (!ts || Number.isNaN(ts)) return '暂无使用记录'
  const start = new Date(now)
  start.setHours(0, 0, 0, 0)
  const dayMs = 24 * 60 * 60 * 1000
  const diff = now - ts
  if (diff < 60 * 60 * 1000) {
    const mins = Math.max(1, Math.round(diff / 60000))
    return `${mins} 分钟前`
  }
  if (diff < 24 * 60 * 60 * 1000) {
    const hours = Math.round(diff / (60 * 60 * 1000))
    return `${hours} 小时前`
  }
  if (ts >= start.getTime()) {
    const d = new Date(ts)
    const hh = String(d.getHours()).padStart(2, '0')
    const mm = String(d.getMinutes()).padStart(2, '0')
    return `今天 ${hh}:${mm}`
  }
  if (ts >= start.getTime() - dayMs) return '昨天'
  const d = new Date(ts)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function formatUpdatedAt(item: CommandRecord): string {
  if (!item.updatedAt) return '—'
  const ts = Date.parse(item.updatedAt)
  if (Number.isNaN(ts)) return item.updatedAt
  const d = new Date(ts)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function filterCommands(
  items: CommandRecord[],
  opts: {
    q?: string
    category?: string
    kind?: '' | CommandKind
    risk?: '' | RiskLevel
    tag?: string
    quick?: QuickFilter
    favorites?: string[]
    recent?: string[]
    prefs?: CommandPrefs
    sort?: CommandSort
  }
): CommandRecord[] {
  const q = (opts.q || '').trim().toLowerCase()
  const favorites = new Set(opts.favorites || [])
  const recent = opts.recent || []
  const prefs = opts.prefs || { favorites: [], recent: [], usage: {} }
  const now = Date.now()

  let list = items
  if (opts.quick === 'favorites') {
    list = list.filter(item => favorites.has(item.id))
  }
  if (opts.quick === 'recent') {
    if (!recent.length) {
      list = []
    } else {
      const order = new Map(recent.map((id, index) => [id, index]))
      list = list
        .filter(item => order.has(item.id))
        .sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0))
    }
  }
  if (opts.quick === 'frequent') list = list.filter(item => isFrequent(item, prefs, now))
  if (opts.category) list = list.filter(item => item.category === opts.category)
  if (opts.kind) list = list.filter(item => item.kind === opts.kind)
  if (opts.risk) list = list.filter(item => item.risk === opts.risk)
  if (opts.tag) list = list.filter(item => item.category === opts.tag || item.tags.includes(opts.tag!))
  if (q) {
    list = list.filter(item => {
      const stepNotes = getGroupSteps(item).map(step => step.note || '').join(' ')
      const flowNotes = getWorkflowSteps(item).map(step => `${step.title} ${step.note || ''}`).join(' ')
      const hay = [
        item.title,
        item.category,
        item.command || '',
        item.description || '',
        item.params || '',
        item.expected || '',
        item.notes || '',
        item.requirement || '',
        item.duration || '',
        stepNotes,
        flowNotes,
        KIND_LABELS[item.kind],
        RISK_LABELS[item.risk],
        ...item.tags
      ].join('\n').toLowerCase()
      return hay.includes(q)
    })
  }

  const sort = opts.sort || 'newest'
  if (opts.quick === 'recent') return list

  if (sort === 'category') {
    return [...list].sort((a, b) => a.category.localeCompare(b.category, 'zh') || a.title.localeCompare(b.title, 'zh'))
  }
  if (sort === 'name') {
    return [...list].sort((a, b) => a.title.localeCompare(b.title, 'zh'))
  }
  if (sort === 'recent' || sort === 'frequent') {
    return [...list].sort((a, b) => {
      if (sort === 'frequent') {
        const diff = getUseCount(b, prefs) - getUseCount(a, prefs)
        if (diff) return diff
      }
      const au = getUsage(prefs, a.id).lastUsed || (a.updatedAt ? Date.parse(a.updatedAt) : 0)
      const bu = getUsage(prefs, b.id).lastUsed || (b.updatedAt ? Date.parse(b.updatedAt) : 0)
      if (bu !== au) return bu - au
      return a.title.localeCompare(b.title, 'zh')
    })
  }

  return [...list].sort((a, b) => {
    const au = a.updatedAt ? Date.parse(a.updatedAt) : (a.createdAt ? Date.parse(a.createdAt) : 0)
    const bu = b.updatedAt ? Date.parse(b.updatedAt) : (b.createdAt ? Date.parse(b.createdAt) : 0)
    if (bu !== au) return (bu || 0) - (au || 0)
    return a.title.localeCompare(b.title, 'zh')
  })
}

export interface CommandStats {
  total: number
  favorites: number
  recent: number
  frequent: number
  weekNew: number
  favWeekNew: number
  recentDelta: number
  byCategory: Record<string, number>
}

export function buildCommandStats(items: CommandRecord[], prefs: CommandPrefs, now = Date.now()): CommandStats {
  const idSet = new Set(items.map(item => item.id))
  const weekNew = items.filter(item => {
    const ts = item.createdAt ? Date.parse(item.createdAt) : 0
    return ts && withinWeek(ts, now)
  }).length

  const favorites = prefs.favorites.filter(id => idSet.has(id)).length
  const recent = prefs.recent.filter(id => idSet.has(id)).length
  const frequent = items.filter(item => isFrequent(item, prefs, now)).length
  const favWeekNew = prefs.favorites.filter(id => {
    if (!idSet.has(id)) return false
    const last = getUsage(prefs, id).lastUsed
    return last ? withinWeek(last, now) : false
  }).length

  const byCategory: Record<string, number> = {}
  for (const cat of COMMAND_CATEGORIES) byCategory[cat] = 0
  for (const item of items) {
    byCategory[item.category] = (byCategory[item.category] || 0) + 1
  }

  const recentWeek = prefs.recent.filter(id => {
    if (!idSet.has(id)) return false
    const last = getUsage(prefs, id).lastUsed
    return last ? withinWeek(last, now) : false
  }).length

  return {
    total: items.length,
    favorites,
    recent,
    frequent,
    weekNew,
    favWeekNew,
    recentDelta: recentWeek,
    byCategory
  }
}

export function resolveGroupCommands(
  group: CommandRecord,
  all: CommandRecord[]
): Array<CommandRecord & { stepNote?: string; stepExpected?: StepExpectedOutput }> {
  const map = new Map(all.map(item => [item.id, item]))
  const out: Array<CommandRecord & { stepNote?: string; stepExpected?: StepExpectedOutput }> = []
  for (const step of getGroupSteps(group)) {
    const item = map.get(step.id)
    const title = (step.title || item?.title || '').trim()
    const command = (step.command || item?.command || '').trim()
    if (!title && !command) continue
    if (item && (item.kind === 'single' || item.kind === 'template')) {
      out.push({
        ...item,
        title: title || item.title,
        command: command || item.command,
        stepNote: step.note,
        stepExpected: step.expected
      })
      continue
    }
    out.push({
      id: step.id,
      kind: 'single',
      title: title || step.id,
      category: group.category,
      tags: [],
      risk: group.risk,
      command,
      stepNote: step.note,
      stepExpected: step.expected,
      source: 'seed'
    })
  }
  return out
}

export function groupCommandsText(group: CommandRecord, all: CommandRecord[]): string {
  return resolveGroupCommands(group, all)
    .map(item => {
      const note = item.stepNote ? ` # ${item.stepNote}` : ''
      return `# ${item.title}${note}\n${item.command}`
    })
    .join('\n\n')
}

export function workflowStepsText(item: CommandRecord): string {
  return getWorkflowSteps(item)
    .map((step, index) => {
      const head = `${index + 1}. ${step.title}${step.note ? ` — ${step.note}` : ''}`
      return step.command ? `${head}\n   ${step.command}` : head
    })
    .join('\n')
}

export function relatedCommands(
  item: CommandRecord,
  all: CommandRecord[],
  kind?: CommandKind,
  limit = 6
): CommandRecord[] {
  const tagSet = new Set(item.tags.map(t => t.toLowerCase()))
  return all
    .filter(entry => {
      if (entry.id === item.id) return false
      if (kind && entry.kind !== kind) return false
      if (!kind && entry.kind !== 'single' && entry.kind !== 'template') return false
      const sameCat = entry.category === item.category
      const shared = entry.tags.some(t => tagSet.has(t.toLowerCase()))
      return sameCat || shared
    })
    .sort((a, b) => {
      const as = a.tags.filter(t => tagSet.has(t.toLowerCase())).length + (a.category === item.category ? 2 : 0)
      const bs = b.tags.filter(t => tagSet.has(t.toLowerCase())).length + (b.category === item.category ? 2 : 0)
      return bs - as
    })
    .slice(0, limit)
}

function emptyPrefs(): CommandPrefs {
  return { favorites: [], recent: [], usage: {} }
}

export function readCommandPrefs(): CommandPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY)
    if (!raw) return emptyPrefs()
    const parsed = JSON.parse(raw) as Partial<CommandPrefs>
    const usage: Record<string, UsageEntry> = {}
    if (parsed.usage && typeof parsed.usage === 'object') {
      for (const [id, value] of Object.entries(parsed.usage)) {
        if (!value || typeof value !== 'object') continue
        const row = value as Partial<UsageEntry>
        usage[id] = {
          count: Number(row.count) || 0,
          lastUsed: Number(row.lastUsed) || 0,
          hits: Array.isArray(row.hits) ? row.hits.map(Number).filter(n => n > 0).slice(0, 60) : []
        }
      }
    }
    return {
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites.map(String) : [],
      recent: Array.isArray(parsed.recent) ? parsed.recent.map(String) : [],
      usage
    }
  } catch {
    return emptyPrefs()
  }
}

export function writeCommandPrefs(prefs: CommandPrefs): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify({
      favorites: [...new Set(prefs.favorites)].slice(0, 200),
      recent: [...new Set(prefs.recent)].slice(0, 40),
      usage: prefs.usage
    }))
  } catch {
    // ignore
  }
}

export function toggleFavorite(id: string): CommandPrefs {
  const prefs = readCommandPrefs()
  const set = new Set(prefs.favorites)
  if (set.has(id)) set.delete(id)
  else set.add(id)
  const next = { ...prefs, favorites: [...set] }
  writeCommandPrefs(next)
  return next
}

export function touchRecent(id: string): CommandPrefs {
  const prefs = readCommandPrefs()
  const now = Date.now()
  const prev = getUsage(prefs, id)
  const hits = [now, ...prev.hits.filter(ts => withinWeek(ts, now))].slice(0, 60)
  const usage = {
    ...prefs.usage,
    [id]: {
      count: (prev.count || 0) + 1,
      lastUsed: now,
      hits
    }
  }
  const recent = [id, ...prefs.recent.filter(item => item !== id)].slice(0, 40)
  const next = { ...prefs, recent, usage }
  writeCommandPrefs(next)
  return next
}

export function slugifyCommandTitle(title: string, existingId?: string): string {
  if (existingId) return existingId
  const base = title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fff]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
  const ascii = base.replace(/[^a-z0-9-]/g, '') || 'command'
  return `${ascii || 'command'}-${Date.now().toString(36).slice(-4)}`
}

export function paginate<T>(items: T[], page: number, pageSize: number): T[] {
  const start = Math.max(0, (page - 1) * pageSize)
  return items.slice(start, start + pageSize)
}

export function pageCount(total: number, pageSize: number): number {
  return Math.max(1, Math.ceil(total / pageSize))
}

export function categoryCount(items: CommandRecord[], category: string): number {
  return items.filter(item => item.category === category).length
}

export function notesToList(notes?: string): string[] {
  if (!notes?.trim()) return []
  return notes
    .split(/\n+/)
    .map(line => line.replace(/^[-*•\d.、]+\s*/, '').trim())
    .filter(Boolean)
}

export const COMMAND_JSON_FORMAT = 'infralab-command'
export const COMMAND_JSON_VERSION = 1

export interface CommandExportPayload {
  format: typeof COMMAND_JSON_FORMAT
  version: number
  exportedAt: string
  command: Omit<CommandRecord, 'id' | 'source' | 'demoUseCount' | 'updatedAt' | 'createdAt' | 'commandIds'>
}

function serializeCommandForExport(item: CommandRecord): CommandExportPayload['command'] {
  const kind = item.kind === 'template' ? 'single' : item.kind
  const steps = kind === 'group' ? getGroupSteps(item) : undefined
  const workflowSteps = kind === 'workflow' ? getWorkflowSteps(item) : undefined
  return {
    kind,
    title: item.title,
    category: item.category,
    tags: [...item.tags],
    risk: item.risk,
    ...(kind === 'single' || kind === 'template'
      ? { command: item.command || '' }
      : {}),
    ...(kind === 'group' ? { steps } : {}),
    ...(kind === 'workflow' ? { workflowSteps } : {}),
    description: item.description || '',
    params: item.params || '',
    expected: item.expected || '',
    ...(item.expectedImages?.length ? { expectedImages: [...item.expectedImages] } : {}),
    notes: item.notes || '',
    ...(item.requirement ? { requirement: item.requirement } : {}),
    ...(kind === 'workflow' && item.duration ? { duration: item.duration } : {}),
    private: item.private === true
  }
}

export function exportCommandToJson(item: CommandRecord): string {
  const payload: CommandExportPayload = {
    format: COMMAND_JSON_FORMAT,
    version: COMMAND_JSON_VERSION,
    exportedAt: new Date().toISOString(),
    command: serializeCommandForExport(item)
  }
  return `${JSON.stringify(payload, null, 2)}\n`
}

export function commandExportFilename(item: CommandRecord): string {
  const base = item.title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fff]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'command'
  const ascii = base.replace(/[^a-z0-9-]/g, '') || 'command'
  return `infralab-command-${ascii}.json`
}

export function parseCommandImportJson(raw: string): CommandRecord {
  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    throw new Error('JSON 解析失败，请检查文件内容。')
  }
  if (!data || typeof data !== 'object') throw new Error('无效的命令 JSON。')
  const root = data as Record<string, unknown>
  const body = (root.command && typeof root.command === 'object'
    ? root.command
    : root) as Record<string, unknown>

  if (root.command) {
    if (root.format !== COMMAND_JSON_FORMAT) {
      throw new Error('不是 InfraLab 命令导出文件（format 不匹配）。')
    }
    const version = Number(root.version || 0)
    if (!Number.isFinite(version) || version < 1 || version > COMMAND_JSON_VERSION) {
      throw new Error(`不支持的导出版本：${root.version}`)
    }
  }

  const title = String(body.title || '').trim()
  if (!title) throw new Error('缺少命令标题。')

  const kind = parseKind(String(body.kind || 'single'))
  if (kind === 'template') {
    // template treated as single for create flow
  }
  const risk = parseRisk(String(body.risk || 'readonly'))
  const tags = Array.isArray(body.tags)
    ? [...new Set(body.tags.map(item => String(item || '').trim()).filter(Boolean))]
    : []
  const command = String(body.command || '').trim()
  const steps = parseSteps(body)
  const workflowSteps = parseWorkflowSteps(body)
  const expectedImages = Array.isArray(body.expectedImages)
    ? body.expectedImages.map(item => String(item || '').trim()).filter(Boolean).slice(0, 6)
    : undefined

  const createKind: CommandKind = kind === 'template' ? 'single' : kind
  if ((createKind === 'single') && !command) {
    throw new Error('单条命令缺少 command 字段。')
  }
  if (createKind === 'group' && !steps.length) {
    throw new Error('命令组至少需要一个 steps 项。')
  }
  if (createKind === 'workflow' && !workflowSteps.length) {
    throw new Error('操作流程至少需要一个 workflowSteps 项。')
  }

  return {
    id: `import-${Date.now().toString(36)}`,
    kind: createKind,
    title,
    category: normalizeCategory(String(body.category || 'Linux 基础')),
    tags,
    risk,
    command: createKind === 'single' ? command : undefined,
    steps: createKind === 'group' ? steps : undefined,
    commandIds: createKind === 'group' ? steps.map(step => step.id) : undefined,
    workflowSteps: createKind === 'workflow' ? workflowSteps : undefined,
    description: String(body.description || ''),
    params: String(body.params || ''),
    expected: String(body.expected || ''),
    expectedImages,
    notes: String(body.notes || ''),
    requirement: String(body.requirement || ''),
    duration: String(body.duration || ''),
    private: body.private === true,
    source: 'seed'
  }
}

export function downloadCommandJson(item: CommandRecord) {
  const blob = new Blob([exportCommandToJson(item)], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = commandExportFilename(item)
  anchor.click()
  URL.revokeObjectURL(url)
}
