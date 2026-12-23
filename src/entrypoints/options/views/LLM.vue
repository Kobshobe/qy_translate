<template>
  <div class="llm-page">
    <div class="llm-container">
      <!-- Header -->
      <header class="llm-header">
        <div class="llm-header__left">
          <h2 class="llm-header__title">{{ geti18nMsg('__llm__') }}</h2>
          <p class="llm-header__desc">{{ geti18nMsg('__manageAI__') }}</p>
          <div class="llm-header__notice">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
            </svg>
            <span>{{ geti18nMsg('__apiKeyLocalOnly__') }}</span>
          </div>
        </div>
        <x-button type="primary" @click="showAddDialog">+ {{ geti18nMsg('__addFirstLLM__') }}</x-button>
      </header>

      <!-- Empty State -->
      <div v-if="llmList.length === 0" class="llm-empty">
        <div class="llm-empty__icon">
          <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 2a4 4 0 0 1 4 4c0 2-2 3-2 5h-4c0-2-2-3-2-5a4 4 0 0 1 4-4z"/>
            <path d="M12 12v4"/>
            <path d="M8 20h8"/>
            <path d="M12 16a2 2 0 0 0 2-2"/>
            <path d="M6 22h12"/>
          </svg>
        </div>
        <h3 class="llm-empty__title">{{ geti18nMsg('__noLLMConfig__') }}</h3>
        <p class="llm-empty__desc">{{ geti18nMsg('__noLLMDesc__') }}</p>
        <x-button type="primary" @click="showAddDialog">{{ geti18nMsg('__addFirstLLM__') }}</x-button>
      </div>

      <!-- Card Grid -->
      <div v-else class="llm-cards">
        <div v-for="item in llmList" :key="item.id" class="llm-card">
          <div class="llm-card__header">
            <div class="llm-card__info">
              <div class="llm-card__avatar" :class="{ 'llm-card__avatar--provider': getLLMIcon(item) }">
                <SvgIcon v-if="getLLMIcon(item)" :type="getLLMIcon(item)" :size="24" />
                <span v-else>{{ item.name.charAt(0).toUpperCase() }}</span>
              </div>
              <div class="llm-card__meta">
                <span class="llm-card__name">{{ item.name }}</span>
                <span class="llm-card__model-badge">{{ item.model }}</span>
              </div>
            </div>
            <div class="llm-card__actions">
              <button class="llm-card__action-btn" :title="geti18nMsg('__edit__')" @click="editItem(item)">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>
                </svg>
              </button>
              <button class="llm-card__action-btn llm-card__action-btn--danger" :title="geti18nMsg('__delete__')" @click="deleteItem(item)">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M3 6h18"/>
                  <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/>
                  <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>
                </svg>
              </button>
            </div>
          </div>
          <div class="llm-card__body">
            <div class="llm-card__detail">
              <span class="llm-card__label">{{ geti18nMsg(item.apiUrl ? '__apiUrl__' : '__llmProvider__') }}</span>
              <span class="llm-card__value">{{ item.apiUrl || providerName(item.provider) }}</span>
            </div>
            <div class="llm-card__detail">
              <span class="llm-card__label">API Key</span>
              <span class="llm-card__value llm-card__value--mono">{{ maskApiKey(item.apiKey) }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <x-dialog
      v-model="dialogVisible"
      :title="isEditing ? geti18nMsg('__editLLM__') : geti18nMsg('__addLLM__')"
      width="540px"
      drawer
    >
      <div class="dialog-form">
        <div class="dialog-form__group">
          <label class="dialog-label">{{ geti18nMsg('__llmProvider__') }}</label>
          <x-select
            :model-value="form.provider"
            :placeholder="geti18nMsg('__llmProvider__')"
            popper-position="fixed"
            @change="changeProvider"
          >
            <x-select-option v-for="provider in llmProviders" :key="provider.id" :value="provider.id" :label="provider.name" />
            <x-select-option :value="CUSTOM_LLM_PROVIDER" :label="geti18nMsg('__llmCustomEndpoint__')" />
          </x-select>
        </div>
        <div v-if="isCustom" class="dialog-form__group">
          <label class="dialog-label">{{ geti18nMsg('__apiUrl__') }}</label>
          <x-input v-model="form.apiUrl" :placeholder="geti18nMsg('__apiUrlPlaceholder__')" />
        </div>
        <div v-if="form.provider" class="dialog-form__group">
          <label class="dialog-label">{{ geti18nMsg('__modelName__') }}</label>
          <x-input v-if="isCustom" v-model="form.model" :placeholder="geti18nMsg('__modelPlaceholder__')" />
          <x-select
            v-else
            :key="form.provider"
            v-model="form.model"
            :placeholder="geti18nMsg('__modelName__')"
            popper-position="fixed"
          >
            <x-select-option v-if="missingSavedModel" :value="form.model" :label="form.model" />
            <x-select-option v-for="model in currentModels" :key="model.id" :value="model.id" :label="modelLabel(model)" />
          </x-select>
        </div>
        <div v-if="reasoningLevels.length" class="dialog-form__group">
          <label class="dialog-label">{{ geti18nMsg('__llmReasoning__') }}</label>
          <x-select
            :key="reasoningLevels.join(',')"
            :model-value="selectedReasoning || ''"
            :placeholder="geti18nMsg('__llmReasoning__')"
            popper-position="fixed"
            @change="form.reasoning = $event || undefined"
          >
            <x-select-option value="" :label="geti18nMsg('__llmReasoning_default__')" />
            <x-select-option
              v-for="level in reasoningLevels"
              :key="level"
              :value="level"
              :label="geti18nMsg(`__llmReasoning_${level}__`)"
            />
          </x-select>
        </div>
        <div class="dialog-form__group">
          <label class="dialog-label">{{ geti18nMsg('__name__') }}</label>
          <x-input v-model="form.name" :placeholder="geti18nMsg('__namePlaceholder__')" />
        </div>
        <div class="dialog-form__group">
          <label class="dialog-label">API Key</label>
          <x-input v-model="form.apiKey" type="password" :placeholder="geti18nMsg('__apiKeyPlaceholder__')" />
        </div>
        <div class="dialog-form__group">
          <label class="dialog-label">{{ geti18nMsg('__customPrompt__') }}</label>
          <textarea
            v-model="form.customPrompt"
            class="dialog-textarea"
            :placeholder="geti18nMsg('__promptPlaceholder__')"
            rows="3"
          ></textarea>
        </div>
      </div>

      <template #footer>
        <div class="dialog-footer">
          <x-button class="dialog-footer__test" :disabled="testing" @click="testConnection">
            {{ geti18nMsg(testing ? '__testing__' : '__testConn__') }}
          </x-button>
          <x-button @click="dialogVisible = false">{{ geti18nMsg('__cancel__') }}</x-button>
          <x-button type="primary" @click="saveItem">{{ geti18nMsg('__confirm__') }}</x-button>
        </div>
      </template>
    </x-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import type { ILLMConfig } from '@/interface/trans'
import { v4 as uuidv4 } from 'uuid'
import { XMessage } from '@/xxui/index'
import { geti18nMsg } from '@/utils/share'
import { eventToGoogle } from '@/utils/analytics'
import { defaultTransEngine } from '@/config'
import { readLLMConfigs, sameLLMConnection, updateLLMConfigs } from '@/translator/llmConfigs'
import { CUSTOM_LLM_PROVIDER, getCatalogModels, getLLMReasoningLevels, llmProviders, resolveLLMModel } from '@/translator/llmProviders'
import { getLLMIcon } from '@/translator/llmIcons'
import type { LLMTranslationResult } from '@/translator/llmTool'
import SvgIcon from '@/components/base/SvgIcon.vue'

const llmList = ref<ILLMConfig[]>([])
const dialogVisible = ref(false)
const activeTest = ref<symbol>()
const testing = computed(() => activeTest.value !== undefined)
const form = ref<ILLMConfig>({ id: '', name: '', apiKey: '', model: '' })
let testedUnsupportedConfig: ILLMConfig | undefined
const isEditing = computed(() => Boolean(form.value.id))
const isCustom = computed(() => form.value.provider === CUSTOM_LLM_PROVIDER)
const currentModels = computed(() => getCatalogModels(form.value.provider ?? ''))
const missingSavedModel = computed(() =>
  Boolean(form.value.model && !currentModels.value.some(model => model.id === form.value.model))
)

watch(dialogVisible, visible => {
  if (!visible) activeTest.value = undefined
}, { flush: 'sync' })

const reasoningLevels = computed(() => getLLMReasoningLevels(resolveLLMModel({
  ...form.value,
  apiUrl: form.value.apiUrl?.trim(),
  model: form.value.model.trim(),
})))
const selectedReasoning = computed(() => {
  const level = form.value.reasoning
  return level && reasoningLevels.value.includes(level) ? level : undefined
})

function providerName(id?: string): string {
  return llmProviders.find(provider => provider.id === id)?.name ?? id ?? ''
}

function modelLabel(model: { id: string; name: string }): string {
  return model.name === model.id ? model.id : `${model.name} (${model.id})`
}

function changeProvider(provider: string) {
  if (provider === form.value.provider) return
  const previousProvider = form.value.provider
  if (!form.value.name || form.value.name === providerName(previousProvider)) {
    form.value.name = provider === CUSTOM_LLM_PROVIDER ? '' : providerName(provider)
  }
  form.value.provider = provider
  form.value.model = ''
  form.value.apiUrl = ''
  form.value.reasoning = undefined
  if (previousProvider) form.value.apiKey = ''
}

function showAddDialog() {
  testedUnsupportedConfig = undefined
  form.value = { id: '', name: '', apiKey: '', model: '' }
  dialogVisible.value = true
}

function editItem(item: ILLMConfig) {
  testedUnsupportedConfig = undefined
  form.value = { ...item, provider: item.apiUrl ? CUSTOM_LLM_PROVIDER : item.provider }
  dialogVisible.value = true
}

function isApiUrl(value: string | undefined): boolean {
  if (!value) return false
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

function getFormConfig(requireName: boolean): ILLMConfig | undefined {
  const { id, provider, name, apiKey, model, apiUrl, customPrompt } = form.value
  let warning = ''
  if (requireName && !name.trim()) {
    warning = '__llmNameRequired__'
  } else if (!provider || !model.trim() || !apiKey.trim() || (!isCustom.value && missingSavedModel.value)) {
    warning = '__llmConnectionRequired__'
  } else if (isCustom.value && !isApiUrl(apiUrl)) {
    warning = '__llmUrlRequired__'
  }
  if (warning) {
    XMessage({ message: geti18nMsg(warning), type: 'warning' })
    return
  }
  const config: ILLMConfig = {
    id,
    provider,
    name: name.trim(),
    apiKey: apiKey.trim(),
    model: model.trim(),
    ...(isCustom.value && apiUrl ? { apiUrl: apiUrl.trim() } : {}),
    ...(selectedReasoning.value ? { reasoning: selectedReasoning.value } : {}),
    ...(customPrompt?.trim() ? { customPrompt: customPrompt.trim() } : {}),
  }
  if (testedUnsupportedConfig && sameLLMConnection(testedUnsupportedConfig, config)) {
    config.toolCallingUnsupported = true
  }
  return config
}

async function deleteItem(item: ILLMConfig) {
  try {
    llmList.value = await updateLLMConfigs(configs => configs.filter(config => config.id !== item.id))
    const { transEngine } = await chrome.storage.sync.get('transEngine')
    if (transEngine === 'llm__' + item.id) {
      await chrome.storage.sync.set({ transEngine: defaultTransEngine })
    }
  } catch {
    XMessage({ message: geti18nMsg('__llmSaveFailed__'), type: 'error' })
    return
  }

  eventToGoogle({
    name: 'delete_llm_engine',
    params: { engine_name: item.name, engine_model: item.model },
  })
}

async function saveItem() {
  const config = getFormConfig(true)
  if (!config) return

  const editing = Boolean(config.id)
  if (!editing) config.id = `${config.provider}_${uuidv4()}`
  try {
    llmList.value = await updateLLMConfigs(configs => {
      if (!editing) return [config, ...configs]
      return configs.map(current => {
        if (current.id !== config.id) return current
        if (current.toolCallingUnsupported && sameLLMConnection(current, config)) {
          config.toolCallingUnsupported = true
        }
        return config
      })
    })
    dialogVisible.value = false
    XMessage({ message: geti18nMsg('__llmSaved__'), type: 'success' })
    eventToGoogle({
      name: editing ? 'edit_llm_engine' : 'add_llm_engine',
      params: { engine_name: config.name, engine_model: config.model, engine_provider: config.provider },
    })
  } catch {
    XMessage({ message: geti18nMsg('__llmSaveFailed__'), type: 'error' })
  }
}

async function testConnection() {
  if (testing.value) return
  const config = getFormConfig(false)
  if (!config) return

  const test = Symbol()
  activeTest.value = test
  try {
    if (config.id) {
      const current = (await readLLMConfigs()).find(item => sameLLMConnection(item, config))
      if (current?.toolCallingUnsupported) config.toolCallingUnsupported = true
    }
    if (activeTest.value !== test) return
    const result: Pick<LLMTranslationResult, 'mode' | 'toolCallingUnsupported'> | null =
      await chrome.runtime.sendMessage({ type: 'testLLMConnection', config })
    if (activeTest.value !== test) return
    if (result?.toolCallingUnsupported) testedUnsupportedConfig = config
    const mode = result?.mode
    const messages = {
      tool: '__llmConnectionOK__',
      text: '__llmConnectionTextOK__',
    }
    const successMessage = mode === 'tool' || mode === 'text' ? messages[mode] : undefined
    XMessage({
      message: geti18nMsg(successMessage ?? '__llmConnectionFailed__'),
      type: successMessage ? 'success' : 'error',
    })
  } catch {
    if (activeTest.value === test) {
      XMessage({ message: geti18nMsg('__llmConnectionFailed__'), type: 'error' })
    }
  } finally {
    if (activeTest.value === test) activeTest.value = undefined
  }
}

function maskApiKey(key: string): string {
  if (key.length <= 8) return '****'
  return key.slice(0, 4) + '****' + key.slice(-4)
}

onMounted(async () => {
  llmList.value = await readLLMConfigs()
})
</script>

<style scoped lang="scss">
/* ==========================================
   Page Layout — max-width container, 8px base
   ========================================== */
.llm-page {
  box-sizing: border-box;
  width: 100%;
  padding: 48px 40px 120px;
  color: var(--xx-text-color-regular);
}

.llm-container {
  max-width: 800px;
  margin: 0 auto;
}

/* ==========================================
   Header — strong visual anchor
   ========================================== */
.llm-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 48px;

  &__left {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  &__title {
    font-size: 24px;
    font-weight: 700;
    margin: 0;
    color: var(--xx-text-color-regular);
  }

  &__desc {
    margin: 0;
    font-size: 14px;
    color: var(--xx-text-color-secondary);
  }

  &__notice {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-top: 12px;
    padding: 8px 12px;
    font-size: 12px;
    line-height: 1.4;

    svg {
      flex-shrink: 0;
      color: var(--xx-c-primary);
    }
  }
}

/* ==========================================
   Empty State — centered visual anchor
   ========================================== */
.llm-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 96px 24px;
  border: 1px dashed var(--xx-border-color);
  border-radius: 12px;
  background: var(--xx-background-color);

  &__icon {
    color: var(--xx-text-color-secondary);
    opacity: 0.4;
    margin-bottom: 24px;
  }

  &__title {
    font-size: 18px;
    font-weight: 600;
    margin: 0 0 8px;
    color: var(--xx-text-color-regular);
  }

  &__desc {
    font-size: 14px;
    margin: 0 0 28px;
    color: var(--xx-text-color-secondary);
    max-width: 340px;
  }
}

/* ==========================================
   Card Grid — 2-column on desktop
   ========================================== */
.llm-cards {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
}

/* ==========================================
   Card — bordered container
   ========================================== */
.llm-card {
  border: 1px solid var(--xx-border-color);
  border-radius: 10px;
  padding: 20px;
  background: var(--xx-background-color);
  transition: box-shadow 0.2s, border-color 0.2s;

  &:hover {
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.06);
    border-color: var(--xx-c-primary);
  }

  /* ---- Header: avatar + name + actions ---- */
  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 16px;
  }

  &__info {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }

  &__avatar {
    width: 36px;
    height: 36px;
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: inherit;
    font-size: 15px;
    font-weight: 600;
    color: var(--xx-text-color-regular);
    flex-shrink: 0;
    background: var(--xx-background-color);
    border: 1px solid var(--xx-border-color);

    &--provider {
      background: transparent;
    }
  }

  &__meta {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }

  &__name {
    font-size: 15px;
    font-weight: 600;
    color: var(--xx-text-color-regular);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__model-badge {
    display: inline-block;
    font-size: 11px;
    font-weight: 500;
    padding: 1px 8px;
    border-radius: 4px;
    background: var(--xx-c-primary);
    color: #fff;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 160px;
  }

  /* ---- Action buttons ---- */
  &__actions {
    display: flex;
    gap: 4px;
    flex-shrink: 0;
  }

  &__action-btn {
    width: 28px;
    height: 28px;
    border: none;
    border-radius: 6px;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    color: var(--xx-text-color-secondary);
    background: transparent;
    transition: background 0.15s, color 0.15s;

    &:hover {
      background: var(--xx-border-color);
      color: var(--xx-text-color-regular);
    }

    &--danger:hover {
      background: rgba(245, 108, 108, 0.1);
      color: var(--xx-c-color-danger);
    }
  }

  /* ---- Body: detail rows ---- */
  &__body {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  &__detail {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  &__label {
    font-size: 11px;
    font-weight: 500;
    color: var(--xx-text-color-secondary);
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }

  &__value {
    font-size: 13px;
    color: var(--xx-text-color-regular);
    word-break: break-all;
    line-height: 1.4;

    &--mono {
      font-family: ui-monospace, 'SF Mono', Menlo, monospace;
      letter-spacing: 0.02em;
    }
  }
}

.dialog-form {
  &__group {
    margin-bottom: 16px;
  }

  :deep(.xx-select__wrapper),
  :deep(.xx-select-input__wrapper) {
    width: 100%;
  }
}

.dialog-label {
  display: block;
  margin-bottom: 8px;
  font-size: 13px;
  font-weight: 500;
  color: var(--xx-text-color-regular);
}

.dialog-textarea {
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
  padding: 8px 12px;
  font-size: 13px;
  border: 1px solid var(--xx-border-color);
  border-radius: 6px;
  background: var(--xx-background-color);
  color: var(--xx-text-color-regular);
  resize: vertical;
  outline: none;
  font-family: inherit;
  &:focus {
    border-color: var(--xx-c-primary);
  }
}

.dialog-footer {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  align-items: center;
  gap: 12px;

  &__test {
    margin-right: auto;
  }
}

/* ==========================================
   Responsive — tablet / mobile
   ========================================== */
@media (max-width: 768px) {
  .llm-page {
    padding: 32px 20px 80px;
  }

  .llm-header {
    flex-direction: column;
    gap: 16px;
    margin-bottom: 32px;
  }

  .llm-cards {
    grid-template-columns: 1fr;
  }

}
</style>
