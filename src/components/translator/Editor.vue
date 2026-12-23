<template>
  <div class="editing-main">
    <div class="editing-top">
      <div class="textarea-box">
        <textarea
          name=""
          id="phrase-editing-dshflsjdfjwoejr"
          v-model="baseHook.E.editingText"
          @keydown="baseHook.E.enterTrans"
          :placeholder="enterTextMsg"
          :autofocus="true"
          ref="editorDOM"
          :style="baseHook.C.mode !== 'simple' ? 'padding-top:10px;': ''"
        ></textarea>
      </div>
      <div class="editing-clear">
        <IconBtn
          v-if="baseHook.E.editingText !== ''"
          type="icon-guanbi1"
          :iconSize=17
          color="#AAAAAA"
          @click="clear"
        />
        <IconBtn
          v-else-if="baseHook.E.lastFindText !== ''"
          type="icon-lishijilu"
          color="#AAAAAA"
          :iconSize=16
          @click="baseHook.E.getLastFindText"
        />
        <IconBtn
          v-else-if="baseHook.E.lastFindText === '' && baseHook.E.lastFindText === ''"
          type="icon-niantie1"
          color="#AAAAAA"
          :iconSize=16
          @click="baseHook.E.pasteAndTrans"
        />
        <div class="editing-extra">
          <IconBtn
            :type="engineIconType || engineIcon"
            :iconSize=18
            @click="openEnginePicker"
          />
          <IconBtn
            type="icon-shezhi"
            color="#AAAAAA"
            :iconSize=18
            @click="openOptions"
          />
          <IconBtn
            type="icon-thumbup"
            color="#AAAAAA"
            :iconSize=18
            :title="reviewTooltip"
            @click="openReview"
          />
        </div>
      </div>
    </div>
    <div class="editing-tool-bar">
      <div class="editing-tool-bar-left">
        <LangController v-if="baseHook.C.mode === 'profession'" />
        <div v-else class="tread-switch-box">
          <div class="tread-switch-text">
            {{ treadWordMsg }}
          </div>
          <x-switch
            v-model="baseHook.C.isTreadWord"
            active-color="#4C8BF5"
            @change="baseHook.changeTreadWord"
          >
          </x-switch>
        </div>
      </div>
      <div class="editing-tool-bar-right">
        <div class="edge-width"></div>
        <div
          v-if="baseHook.findStatus !== 'editLoading'"
          style="transform: rotate(180deg)"
        >
          <IconBtn
            type="icon-zuojiantou"
            :iconSize=20
            @click="baseHook.E.trans('popup_icon')"
          />
        </div>
        <Loading v-else />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  defineComponent,
  inject,
  onMounted,
  ref,
  watch
} from "vue";
import IconBtn from "../base/IconBtn.vue";
import Loading from "../base/Loading.vue";
import LangController from "./LangController.vue";
import { openReviewPage } from "@/utils/review";
import { transHook } from "@/hook/translatorHook";
import { getTransEngineIcon, getLLMProviderIconType } from "@/translator/trans_base";
import type { IBaseHook} from '@/interface/trans';

const baseHook = inject("baseHook") as IBaseHook;
const editorDOM = ref<any | null>(null);

const engineIcon = ref(getTransEngineIcon(baseHook.C.transEngine ?? ''))
const engineIconType = ref('')
async function refreshEngineIcon() {
  const engine = baseHook.C.transEngine ?? ''
  engineIcon.value = getTransEngineIcon(engine)
  engineIconType.value = ''
  if (engine.startsWith('llm__')) {
    engineIconType.value = await getLLMProviderIconType(engine)
  }
}
watch(() => baseHook.C.transEngine, refreshEngineIcon, { immediate: true })

function clear() {
  baseHook.E.clear()
  editorDOM.value.focus()
}

function openOptions() {
  baseHook.openOptionsPage('popup')
}

function openReview() {
  // No toast here: the popup closes as soon as the store tab opens.
  openReviewPage('popup')
}

function openEnginePicker() {
  if (!baseHook.T) {
    baseHook.T = transHook(baseHook)
  }
  baseHook.T.fail.mode = 'picker'
  baseHook.T.fail.engine = (baseHook.C.transEngine ?? '') as typeof baseHook.T.fail.engine
  baseHook.T.fail.show = true
  baseHook.eventToAnalytic({
    name: 'engine_picker_open',
    params: {
      currentEngine: baseHook.C.transEngine ?? '',
      scene: baseHook.mode,
    },
  })
}

onMounted(() => {
  editorDOM.value.focus()
})

const enterTextMsg = chrome.i18n.getMessage("enterText");
const treadWordMsg = chrome.i18n.getMessage("treadWord");
const reviewTooltip = chrome.i18n.getMessage("__reviewTooltip__");

defineComponent({name: "TransEditor"})
</script>

<style lang="scss" scoped>

.editing-main {
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  transition: 2s height;
  .editing-top {
    position: relative;
    display: flex;
    flex-wrap: nowrap;
    width: 100%;
    height: 230px;
    .textarea-box {
      box-sizing: border-box;
      height: 100%;
      width: 100%;
      padding: 1px $transEdgePadding 0 $transEdgePadding;
      #phrase-editing-dshflsjdfjwoejr {
        height: 100%;
        width: 100%;
        font-size: 18px;
        border: none;
        resize: none;
        outline: none;
        background-color: var(--xx-background-color);
      }
    }
    .editing-clear {
      position: absolute;
      top: -17px;
      right: 0;
      display: flex;
      justify-content: center;
      align-items: flex-start;
      width: 40px;
      height: 40px;
      flex-shrink: 0;
      padding-top: 12px;
      z-index: 5;
      .editing-extra {
        position: absolute;
        top: 100%;
        left: 0;
        right: 0;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 4px;
        padding-top: 2px;
        opacity: 0;
        pointer-events: none;
        transition: opacity 0.2s ease;
      }
    }
    .editing-clear:hover .editing-extra {
      opacity: 1;
      pointer-events: auto;
    }
  }
  .editing-tool-bar {
    box-sizing: border-box;
    display: flex;
    justify-content: space-between;
    align-items: center;
    width: 100%;
    height: 50px;
    padding: 0 $transEdgePadding 0 12px;
    .editing-tool-bar-left {
      display: flex;
      flex-wrap: nowrap;
      align-items: center;
      width: 100%;
      height: 100%;
      .tread-switch-box {
        display: flex;
        align-items: center;
        opacity: 0;
        transition: opacity 0.5s;
        width: 100%;
        .tread-switch-text {
          font-size: 16px;
          padding-left: 5px;
          padding-right: 10px;
          color: #555;
        }
      }
      .tread-switch-box:hover {
        opacity: 1;
      }
    }
    .editing-tool-bar-right {
      display: flex;
      flex-wrap: nowrap;
      align-items: center;
      justify-content: flex-end;
      width: 15%;
      height: 100%;
    }
  }

  ::-webkit-scrollbar {
    width: 4px;
  }
  /* 滚动槽 */
  ::-webkit-scrollbar-track {
    -webkit-box-shadow: inset006pxrgba(0, 0, 0, 0.3);
    border-radius: 10px;
  }
  /* 滚动条滑块 */
  ::-webkit-scrollbar-thumb {
    border-radius: 10px;
    background: rgba(0, 0, 0, 0.1);
    -webkit-box-shadow: inset006pxrgba(0, 0, 0, 0.5);
  }
}
</style>
