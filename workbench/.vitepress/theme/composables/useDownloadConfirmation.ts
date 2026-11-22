import { computed, ref, type Ref } from 'vue'

export function useDownloadConfirmation(markdown: Ref<string>) {
  const requested = ref<string | null>(null)
  const confirmed = ref<string | null>(null)
  const canConfirm = computed(() => requested.value !== null && requested.value === markdown.value && confirmed.value !== markdown.value)
  const isConfirmed = computed(() => confirmed.value !== null && confirmed.value === markdown.value)
  function request(snapshot: string) { requested.value = snapshot }
  function confirm() {
    if (!canConfirm.value) return false
    confirmed.value = requested.value
    return true
  }
  return { canConfirm, isConfirmed, request, confirm }
}
