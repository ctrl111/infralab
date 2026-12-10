<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { Expand, Minus, Plus, RotateCcw, X, ZoomIn } from '@lucide/vue'

const MIN_ZOOM = 1
const MAX_ZOOM = 4
const ZOOM_STEP = 0.25

const props = defineProps<{
  images: string[]
  alt?: string
}>()

const openIndex = ref<number | null>(null)
const entered = ref(false)
const zoom = ref(1)
const offsetX = ref(0)
const offsetY = ref(0)
const dragging = ref(false)
const dragMoved = ref(false)

let dragStartX = 0
let dragStartY = 0
let originX = 0
let originY = 0

const open = computed(() => openIndex.value !== null)
const currentSrc = computed(() =>
  openIndex.value === null ? '' : props.images[openIndex.value] || ''
)
const currentLabel = computed(() => {
  if (openIndex.value === null) return ''
  return `${openIndex.value + 1} / ${props.images.length}`
})
const zoomLabel = computed(() => `${Math.round(zoom.value * 100)}%`)
const imageStyle = computed(() => ({
  transform: `translate(${offsetX.value}px, ${offsetY.value}px) scale(${zoom.value})`,
  cursor: zoom.value > 1 ? (dragging.value ? 'grabbing' : 'grab') : 'zoom-in'
}))

function resetZoom() {
  zoom.value = 1
  offsetX.value = 0
  offsetY.value = 0
  dragging.value = false
  dragMoved.value = false
}

function clampZoom(value: number) {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(value * 100) / 100))
}

function setZoom(next: number) {
  const value = clampZoom(next)
  zoom.value = value
  if (value === 1) {
    offsetX.value = 0
    offsetY.value = 0
  }
}

function zoomIn() {
  setZoom(zoom.value + ZOOM_STEP)
}

function zoomOut() {
  setZoom(zoom.value - ZOOM_STEP)
}

function toggleZoom() {
  if (zoom.value > 1) resetZoom()
  else setZoom(2)
}

function openAt(index: number) {
  if (index < 0 || index >= props.images.length) return
  resetZoom()
  openIndex.value = index
  requestAnimationFrame(() => {
    entered.value = true
  })
}

function close() {
  entered.value = false
  window.setTimeout(() => {
    openIndex.value = null
    resetZoom()
  }, 160)
}

function showPrev() {
  if (openIndex.value === null || props.images.length < 2) return
  resetZoom()
  openIndex.value = (openIndex.value - 1 + props.images.length) % props.images.length
}

function showNext() {
  if (openIndex.value === null || props.images.length < 2) return
  resetZoom()
  openIndex.value = (openIndex.value + 1) % props.images.length
}

function onWheel(event: WheelEvent) {
  if (!open.value) return
  event.preventDefault()
  if (event.deltaY < 0) zoomIn()
  else zoomOut()
}

function onPointerDown(event: PointerEvent) {
  if (zoom.value <= 1) return
  dragging.value = true
  dragMoved.value = false
  dragStartX = event.clientX
  dragStartY = event.clientY
  originX = offsetX.value
  originY = offsetY.value
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
}

function onPointerMove(event: PointerEvent) {
  if (!dragging.value) return
  const dx = event.clientX - dragStartX
  const dy = event.clientY - dragStartY
  if (Math.abs(dx) > 2 || Math.abs(dy) > 2) dragMoved.value = true
  offsetX.value = originX + dx
  offsetY.value = originY + dy
}

function onPointerUp(event: PointerEvent) {
  if (!dragging.value) return
  dragging.value = false
  try {
    ;(event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId)
  } catch {
    // ignore
  }
}

function onImageClick() {
  if (dragMoved.value) {
    dragMoved.value = false
    return
  }
  toggleZoom()
}

function onKeydown(event: KeyboardEvent) {
  if (!open.value) return
  if (event.key === 'Escape') close()
  if (event.key === 'ArrowLeft') showPrev()
  if (event.key === 'ArrowRight') showNext()
  if (event.key === '+' || event.key === '=') {
    event.preventDefault()
    zoomIn()
  }
  if (event.key === '-' || event.key === '_') {
    event.preventDefault()
    zoomOut()
  }
  if (event.key === '0') resetZoom()
}

watch(
  () => props.images,
  () => {
    if (openIndex.value !== null && openIndex.value >= props.images.length) close()
  }
)

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div v-if="images.length" class="cmd-expected-gallery">
    <button
      v-for="(src, index) in images"
      :key="`${src.slice(0, 24)}-${index}`"
      type="button"
      class="cmd-expected-thumb"
      :aria-label="`放大查看第 ${index + 1} 张图片`"
      @click="openAt(index)"
    >
      <img :src="src" :alt="alt || '预期输出示例'" loading="lazy">
      <span class="cmd-expected-thumb-mask" aria-hidden="true">
        <Expand :size="16" :stroke-width="2" />
      </span>
    </button>

    <Teleport to="body">
      <div
        v-if="open"
        class="cmd-lightbox"
        :class="{ 'is-open': entered, 'is-zoomed': zoom > 1 }"
        role="dialog"
        aria-modal="true"
        aria-label="图片预览"
        @click.self="close"
        @wheel.prevent="onWheel"
      >
        <div class="cmd-lightbox-toolbar" @click.stop>
          <button type="button" class="cmd-lightbox-tool" aria-label="缩小" :disabled="zoom <= MIN_ZOOM" @click="zoomOut">
            <Minus :size="16" />
          </button>
          <span class="cmd-lightbox-zoom-label">{{ zoomLabel }}</span>
          <button type="button" class="cmd-lightbox-tool" aria-label="放大" :disabled="zoom >= MAX_ZOOM" @click="zoomIn">
            <Plus :size="16" />
          </button>
          <button type="button" class="cmd-lightbox-tool" aria-label="重置缩放" :disabled="zoom === 1" @click="resetZoom">
            <RotateCcw :size="15" />
          </button>
          <button type="button" class="cmd-lightbox-tool is-primary" aria-label="切换放大" @click="toggleZoom">
            <ZoomIn :size="15" />
            {{ zoom > 1 ? '还原' : '放大' }}
          </button>
        </div>

        <button type="button" class="cmd-lightbox-close" aria-label="关闭" @click="close">
          <X :size="18" />
        </button>
        <button
          v-if="images.length > 1"
          type="button"
          class="cmd-lightbox-nav is-prev"
          aria-label="上一张"
          @click="showPrev"
        >‹</button>

        <figure class="cmd-lightbox-figure" @click.stop>
          <div
            class="cmd-lightbox-stage"
            @pointerdown="onPointerDown"
            @pointermove="onPointerMove"
            @pointerup="onPointerUp"
            @pointercancel="onPointerUp"
            @dblclick.prevent="toggleZoom"
            @click="onImageClick"
          >
            <img
              :src="currentSrc"
              :alt="alt || '预期输出示例'"
              :style="imageStyle"
              draggable="false"
            >
          </div>
          <figcaption>
            <template v-if="images.length > 1">{{ currentLabel }} · </template>
            滚轮或按钮缩放，拖动可平移
          </figcaption>
        </figure>

        <button
          v-if="images.length > 1"
          type="button"
          class="cmd-lightbox-nav is-next"
          aria-label="下一张"
          @click="showNext"
        >›</button>
      </div>
    </Teleport>
  </div>
</template>
