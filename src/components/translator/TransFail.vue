<template>
  <div class="fail-overlay" @click="baseHook.T.fail.hide">
    <div class="fail-card" @click.stop="">
      <div class="fail-title">{{ titleMsg }}</div>
      <div class="fail-engine-list">
        <template v-for="group in engineGroups" :key="group.code">
          <div class="fail-group-label">{{ group.label }}</div>
          <div
            v-for="engine in group.engines"
            :key="engine.code"
            class="fail-engine-option"
            :class="{
              'fail-engine-selected': baseHook.T.fail.engine === engine.code,
              'fail-engine-current': engine.code === currentEngine
            }"
            @click="pick(engine.code)"
          >
            <span class="fail-engine-label">{{ engine.label }}</span>
          </div>
        </template>
      </div>
      <x-checkbox
        v-model="baseHook.T.fail.persist"
        :label="persistMsg"
        class="fail-persist-checkbox"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, inject, ref, watch } from "vue";
import { loadEngineGroups, type EngineGroup } from "@/utils/engineGroups";
import type { IBaseHook } from "@/interface/trans";

const baseHook = inject("baseHook") as IBaseHook;

const failTitleMsg = chrome.i18n.getMessage("__transFailed__");
const selectEngineMsg = chrome.i18n.getMessage("__selectEngine__");
const persistMsg = chrome.i18n.getMessage("__setAsDefaultEngine__");

const titleMsg = computed(() =>
  baseHook.T.fail.mode === 'picker' ? selectEngineMsg : failTitleMsg
);

const engineGroups = ref<EngineGroup[]>([])

const currentEngine = computed(() => baseHook.C.transEngine ?? '')

function pick(code: string) {
  if (code !== '__add_more__') {
    baseHook.eventToAnalytic({
      name: 'engine_picker_select',
      params: {
        originalEngine: baseHook.C.transEngine ?? '',
        selectedEngine: code,
        setAsDefault: baseHook.T.fail.persist,
        scene: baseHook.mode,
      },
    })
  }
  baseHook.T.fail.engine = code as typeof baseHook.T.fail.engine;
  baseHook.T.fail.choose();
}

watch(
  () => baseHook.T.fail.show,
  (show) => {
    if (show) {
      loadEngineGroups().then((groups) => {
        engineGroups.value = groups
      })
    }
  },
  { immediate: true }
)
</script>

<style lang="scss" scoped>
.fail-overlay {
  box-sizing: border-box;
  position: absolute;
  top: 0;
  left: 0;
  bottom: 0;
  right: 0;
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 12px 20px;
  background-color: transparent;
  .fail-card {
    display: flex;
    flex-direction: column;
    flex-wrap: nowrap;
    box-sizing: border-box;
    border-radius: 5px;
    padding: 18px 16px 12px 16px;
    min-width: 220px;
    max-height: 100%;
    background-color: var(--xx-background-color);
    border: 1px solid var(--xx-border-color);
    box-shadow: 0 2px 12px 0 rgba(0, 0, 0, 0.1);
    font-size: 14px;
    .fail-title {
      padding-bottom: 8px;
      color: var(--xx-common-text-color);
      font-weight: bold;
    }
    .fail-engine-list {
      overflow-y: auto;
      padding: 4px 0;
      border: 1px solid var(--xx-border-color);
      border-radius: 4px;
      &::-webkit-scrollbar {
        width: 5px;
      }
      &::-webkit-scrollbar-track {
        background-color: transparent;
      }
      &::-webkit-scrollbar-thumb {
        border-radius: 4px;
        background: rgba(0, 0, 0, 0);
        opacity: 0;
        transition: opacity 0.3s ease-in-out;
      }
      &:hover::-webkit-scrollbar-thumb {
        background: rgba(0, 0, 0, 0.1);
        opacity: 1;
      }
      .fail-group-label {
        padding: 4px 12px;
        font-size: 12px;
        color: var(--xx-text-color-secondary, #999);
      }
      .fail-engine-option {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding-left: 20px;
        padding-right: 12px;
        height: 32px;
        color: var(--xx-text-color-regular);
        cursor: pointer;
        .fail-engine-label {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        &:hover {
          background-color: var(--xx-fill-color);
        }
      }
      .fail-engine-current .fail-engine-label {
        color: var(--xx-c-primary);
        font-weight: 600;
      }
      .fail-engine-selected {
        color: var(--xx-c-primary);
        font-weight: 500;
      }
    }
    :deep(.fail-persist-checkbox) {
      margin-top: 8px;
    }
  }
}
</style>
