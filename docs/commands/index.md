<script setup>
import CommandCatalog from '../.vitepress/theme/components/CommandCatalog.vue'
</script>

# 命令手册

第一批只读命令示例。按用途、命令名称或依赖快速查找，复制后在目标主机执行。

<CommandCatalog />

以下按领域保留完整使用说明，供阅读与文档搜索。

## GPU

```bash
# -L：列出 GPU 及 UUID
nvidia-smi -L

# -q：输出详细设备信息
nvidia-smi -q
```

需要已安装并正常工作的 NVIDIA 驱动。

## DPU 与 PCIe

```bash
# -nn：同时显示设备名称与数字 ID
lspci -nn
```

从主机侧查看 PCIe 设备。此命令需要 `pciutils`，不能单凭枚举结果判断 DPU 整体健康状态。

## 网络

```bash
# -br：简洁输出；link：查看链路设备
ip -br link
```

用于查看接口与链路状态，需要 `iproute2`。

## Linux

```bash
# -k：内核日志；-b：本次启动；--no-pager：直接输出
journalctl -k -b --no-pager
```

适用于使用 systemd journal 的系统；日志读取权限由系统配置决定。
