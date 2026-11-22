export const commands = [
  { id: 'gpu-list', category: 'GPU', title: '列出 GPU 设备', command: 'nvidia-smi -L', description: '查看 GPU 及 UUID。', requirement: '需要已安装并正常工作的 NVIDIA 驱动。', guide: 'gpu' },
  { id: 'gpu-details', category: 'GPU', title: '查看 GPU 详细状态', command: 'nvidia-smi -q', description: '采集详细设备信息，用于巡检与基线比较。', requirement: '需要已安装并正常工作的 NVIDIA 驱动。', guide: 'gpu' },
  { id: 'pcie', category: 'DPU 与 PCIe', title: '枚举 PCIe 设备', command: 'lspci -nn', description: '同时显示设备名称与数字 ID。', requirement: '需要 pciutils；枚举结果不能单独判断 DPU 整体健康。', guide: 'dpu-与-pcie' },
  { id: 'network', category: '网络', title: '查看网络链路', command: 'ip -br link', description: '简洁显示接口与链路状态。', requirement: '需要 iproute2。', guide: '网络' },
  { id: 'kernel', category: 'Linux', title: '读取本次启动内核日志', command: 'journalctl -k -b --no-pager', description: '筛选本次启动的内核消息，直接输出。', requirement: '适用于 systemd journal；读取权限由系统配置决定。', guide: 'linux' }
]
