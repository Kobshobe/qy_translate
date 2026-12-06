<template>
  <x-dialog :title="geti18nMsg('__openRemotePDF__')" v-model="dialogVisible" width="500px">
    <x-input v-model="input" :placeholder="geti18nMsg('__enterLink__')" />
    <template #footer>
      <span class="dialog-footer">
        <x-button @click="dialogVisible = false">{{ geti18nMsg('__reduce__') }}</x-button>
        <x-size-box width="15px" />
        <x-button type="primary" @click="openLinkPDF">{{ geti18nMsg('__confirm__') }}</x-button>
      </span>
    </template>
  </x-dialog>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { geti18nMsg } from '@/utils/share'
import { openPDFReader } from '@/utils/chromeApi'

const dialogVisible = ref(false)
const input = ref('')

onMounted(() => {
  document.getElementById('open-link')!.addEventListener('click', () => {
    dialogVisible.value = true
  })
})

function openLinkPDF() {
  const link = input.value.trim()
  if (link.length > 4) {
    dialogVisible.value = false
    openPDFReader('openLink', link)
  }
}
</script>

<style scoped lang="scss">
.dialog-footer {
  display: flex;
  justify-content: end;
}
</style>