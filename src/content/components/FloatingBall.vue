<template>
  <ThemeElement>
    <!-- outer element must not be a native button: settings/feedback buttons
         live inside it, and <button> cannot nest <button> -->
    <div
      v-show="showBall"
      id="qyt-floating-ball"
      ref="ballRef"
      role="button"
      tabindex="0"
      :class="['qyt-fb-ball', sideClass, { 'qyt-fb-dragging': isDragging }]"
      :style="ballStyle"
      @click.prevent="onClick"
      @mousedown.prevent="onDragStart"
      @keydown.enter.prevent="onClick"
      @keydown.space.prevent="onClick"
    >
    <img
      :src="logoUrl"
      alt="QY Translate"
      draggable="false"
      class="qyt-fb-logo"
    />
    <img
      v-show="showFinishBadge"
      :src="finishUrl"
      alt="done"
      draggable="false"
      class="qyt-fb-finish"
    />
    <span class="qyt-fb-hover-bridge" aria-hidden="true" />
    <span class="qyt-fb-tip">{{ titleText }}</span>
    <button
      class="qyt-fb-settings"
      :title="settingsTitle"
      @click.stop="openSettings"
    >
      <SvgIcon type="icon-shezhi" :size="12" color="currentColor" />
    </button>
    <button
      class="qyt-fb-feedback"
      :title="feedbackTitle"
      @click.stop="openFeedback"
    >
      <SvgIcon type="icon-fankui" :size="12" color="currentColor" />
    </button>
    <button
      class="qyt-fb-review"
      :title="reviewTitle"
      @click.stop="openReview"
    >
      <SvgIcon type="icon-thumbup" :size="12" color="currentColor" />
    </button>
    <span v-if="reviewToastShow" class="qyt-fb-review-toast" role="status">{{ reviewToastText }}</span>
    </div>
  </ThemeElement>
</template>

<script setup lang="ts">
import { ref, computed, reactive, onMounted, onUnmounted } from 'vue'
import { PageTransEngine } from '../pageTrans/pageTransEngine'
import ThemeElement from '@/components/base/ThemeElement.vue'
import SvgIcon from '@/components/base/SvgIcon.vue'
import { eventToGoogle } from '@/utils/analytics'
import { openReviewPage } from '@/utils/review'

/* ============================================================
   Engine
   ============================================================ */
let engine: PageTransEngine | null = null

/* ============================================================
   Assets
   ============================================================ */
const logoUrl = chrome.runtime.getURL('assets/images/logo.png')
const finishUrl = chrome.runtime.getURL('assets/images/finish.svg')

/* ============================================================
   Reactive state
   ============================================================ */
const ballRef = ref<HTMLDivElement | null>(null)
const isDragging = ref(false)
const visible = ref(true)
const side = ref<'left' | 'right'>('right')
const engineStatus = ref<string>('idle')

// Content script runs with all_frames: true, so ad/embedded iframes would each
// render their own ball overlapping the page. Only show the ball in the top window.
const isTopFrame = window.top === window.self

// Hide the floating ball while any element is in fullscreen (Fullscreen API)
const fullscreenHides = ref(false)
const showBall = computed(() => isTopFrame && visible.value && !fullscreenHides.value)

const ballStyle = reactive({
  left: 'auto',
  top: 'calc(50% - 15px)',
  right: '0px',
  bottom: 'auto',
  transform: 'none',
})

const toggling = ref(false)

/* ============================================================
   Computed properties
   ============================================================ */
const sideClass = computed(() => `qyt-fb-${side.value}`)

const titleText = computed(() => {
  switch (engineStatus.value) {
    case 'extracting':
    case 'translating':
      return chrome.i18n.getMessage('__translating__')
    case 'translated':
      return chrome.i18n.getMessage('__showOriginal__')
    case 'restoring':
      return chrome.i18n.getMessage('__restoring__')
    default:
      return chrome.i18n.getMessage('__pageTrans__')
  }
})

const showFinishBadge = computed(() => engineStatus.value === 'translated')

const settingsTitle = chrome.i18n.getMessage('__options__')
const feedbackTitle = chrome.i18n.getMessage('contactUs')
const reviewTitle = chrome.i18n.getMessage('__reviewTooltip__')
const reviewToastText = chrome.i18n.getMessage('__reviewToast__')
const reviewToastShow = ref(false)
let reviewToastTimer: ReturnType<typeof setTimeout> | undefined

/* ============================================================
   Initialization
   ============================================================ */
let messageHandler: ((msg: any, sender: chrome.runtime.MessageSender) => void) | null = null

/* ============================================================
   Fullscreen detection
   ============================================================ */
function updateFullscreenState(): void {
  const el =
    document.fullscreenElement ||
    (document as Document & { webkitFullscreenElement: Element | null }).webkitFullscreenElement
  // Hide the ball when any element enters fullscreen (video/image/iframe/whole page, etc.)
  fullscreenHides.value = !!el
}

function onFullscreenChange(): void {
  updateFullscreenState()
}

onMounted(async () => {
  // Initialize only in the top window; skip iframes
  if (window.top !== window.self) return

  // Fullscreen API listeners (with Safari prefix fallback)
  document.addEventListener('fullscreenchange', onFullscreenChange)
  document.addEventListener('webkitfullscreenchange', onFullscreenChange)
  updateFullscreenState()

  engine = new PageTransEngine()
  engine.onStatusChange = (status) => {
    engineStatus.value = status
  }
  await engine.init()

  // Load floating ball config from storage
  const result = await chrome.storage.sync.get(['fbVisible', 'fbDefaultSide'])
  if (result.fbDefaultSide === 'left') {
    side.value = 'left'
    ballStyle.left = '0px'
    ballStyle.right = 'auto'
  }
  if (result.fbVisible === false) {
    visible.value = false
  }

  // Listen for storage changes
  chrome.storage.onChanged.addListener(storageChangeHandler)

  // Listen for messages from background (shortcuts, etc.)
  messageHandler = (msg, sender) => {
    if (sender.id !== chrome.runtime.id) return
    switch (msg.action) {
      case 'togglePageTrans':
        engine?.toggle(msg.engine)
        break
      case 'translatePage':
        engine?.extract()
        engine?.translate(msg.engine)
        break
      case 'restorePage':
        engine?.restore()
        break
    }
  }
  chrome.runtime.onMessage.addListener(messageHandler)
})

onUnmounted(() => {
  clearTimeout(reviewToastTimer)
  chrome.storage.onChanged.removeListener(storageChangeHandler)
  document.removeEventListener('fullscreenchange', onFullscreenChange)
  document.removeEventListener('webkitfullscreenchange', onFullscreenChange)
  if (messageHandler) {
    chrome.runtime.onMessage.removeListener(messageHandler)
    messageHandler = null
  }
  engine?.destroy()
  engine = null
})

/* ============================================================
   Storage change listener
   ============================================================ */
function storageChangeHandler(
  changes: { [key: string]: chrome.storage.StorageChange },
  areaName: string
): void {
  if (areaName !== 'sync') return

  if (changes.fbVisible) {
    visible.value = changes.fbVisible.newValue !== false
  }

  if (changes.fbDefaultSide) {
    const newSide = changes.fbDefaultSide.newValue as 'left' | 'right'
    side.value = newSide
    if (newSide === 'left') {
      ballStyle.left = ballStyle.left || '0px'
      ballStyle.right = 'auto'
    } else {
      ballStyle.left = 'auto'
      ballStyle.right = ballStyle.right || '0px'
    }
  }

  // Style/mode config changes
  if (changes.pageTransStyle) {
    engine?.updateConfig({ transStyle: changes.pageTransStyle.newValue })
    engine?.renderEngine.applyStyle(changes.pageTransStyle.newValue)
  }
  if (changes.pageTransDisplayMode) {
    engine?.updateConfig({ displayMode: changes.pageTransDisplayMode.newValue })
    engine?.renderEngine.switchMode(changes.pageTransDisplayMode.newValue)
  }
  if (changes.pageTransDimOriginal) {
    engine?.renderEngine.applyDimOriginal(changes.pageTransDimOriginal.newValue)
  }
}

/* ============================================================
   Settings button
   ============================================================ */
function openSettings(): void {
  const port = chrome.runtime.connect({ name: 'openOptionsPage' })
  port.postMessage({ req: { type: 'floatingBall', hash: '#/settings/page-trans' } })
  port.disconnect()
}

/* ============================================================
   Feedback button
   ============================================================ */
function openFeedback(): void {
  window.open('https://wj.qq.com/s2/27527458/vlhq/')
  eventToGoogle({
    name: 'toFeedback',
    params: { locale: chrome.i18n.getMessage('@@ui_locale') },
  })
}

/* ============================================================
   Review button
   ============================================================ */
function openReview(): void {
  openReviewPage('floating_ball')
  reviewToastShow.value = true
  clearTimeout(reviewToastTimer)
  reviewToastTimer = setTimeout(() => {
    reviewToastShow.value = false
  }, 4000)
}

/* ============================================================
   Click handling
   ============================================================ */
async function onClick(): Promise<void> {
  if (isDragging.value) {
    isDragging.value = false
    return
  }
  if (toggling.value) return
  toggling.value = true
  try {
    await engine?.toggle()
  } finally {
    toggling.value = false
  }
}

/* ============================================================
   Drag logic
   ============================================================ */
function onDragStart(e: MouseEvent): void {
  const ball = ballRef.value
  if (!ball) return

  isDragging.value = false
  const startX = e.clientX
  const startY = e.clientY
  const rect = ball.getBoundingClientRect()
  const offsetX = e.clientX - rect.left
  const offsetY = e.clientY - rect.top

  // inline style on the page body: a shadow-root stylesheet cannot target it
  document.body.style.userSelect = 'none'
  ;(document.body.style as any).webkitUserSelect = 'none'

  function onMove(ev: MouseEvent) {
    if (Math.abs(ev.clientX - startX) > 3 || Math.abs(ev.clientY - startY) > 3) {
      isDragging.value = true
    }
    ballStyle.left = `${ev.clientX - offsetX}px`
    ballStyle.top = `${ev.clientY - offsetY}px`
    ballStyle.right = 'auto'
    ballStyle.bottom = 'auto'
  }

  function onUp() {
    document.removeEventListener('mousemove', onMove)
    document.removeEventListener('mouseup', onUp)
    document.body.style.userSelect = ''
    ;(document.body.style as any).webkitUserSelect = ''
    snapToSide()
  }

  document.addEventListener('mousemove', onMove)
  document.addEventListener('mouseup', onUp)
}

/* ============================================================
   Snap to the nearest side
   ============================================================ */
function snapToSide(): void {
  const ball = ballRef.value
  if (!ball) return

  const rect = ball.getBoundingClientRect()
  const centerX = rect.left + rect.width / 2
  const viewportWidth = window.innerWidth

  if (centerX < viewportWidth / 2) {
    side.value = 'left'
    ballStyle.left = '0px'
    ballStyle.right = 'auto'
  } else {
    side.value = 'right'
    ballStyle.right = '0px'
    ballStyle.left = 'auto'
  }
  ballStyle.top = `${rect.top}px`
  ballStyle.transform = 'none'
}
</script>

<style lang="scss" scoped>
#qyt-floating-ball {
  all: initial;
  position: fixed;
  z-index: 2147483647;
  box-sizing: content-box;
  width: 30px;
  min-width: 30px;
  max-width: 30px;
  height: 30px;
  min-height: 30px;
  max-height: 30px;
  margin: 0;
  border: none;
  border-radius: 6px;
  background: var(--xx-background-color);
  color: #fff;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  transition: all 0.2s ease;
  opacity: 0.65;
  padding: 0;
  outline: none;
  -webkit-appearance: none;
  appearance: none;
  flex-shrink: 0;
  flex-grow: 0;
  line-height: 1;
  font-family: inherit;

  &:hover {
    opacity: 1;
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.25);
    transform: scale(1.05);

    .qyt-fb-tip {
      opacity: 1;
    }
  }
}

/* Snap left: remove left rounded corners */
#qyt-floating-ball.qyt-fb-left {
  border-radius: 0 6px 6px 0;
}

/* Snap right: remove right rounded corners */
#qyt-floating-ball.qyt-fb-right {
  border-radius: 6px 0 0 6px;
}

/* Dragging: disable transition */
#qyt-floating-ball.qyt-fb-dragging {
  transition: none !important;
  opacity: 0.9;
}

.qyt-fb-logo {
  all: initial;
  display: block;
  width: 20px;
  min-width: 20px;
  max-width: 20px;
  height: 20px;
  min-height: 20px;
  max-height: 20px;
  margin: 0;
  padding: 0;
  border: none;
  pointer-events: none;
  border-radius: 4px;
  box-sizing: content-box;
}

.qyt-fb-finish {
  all: initial;
  position: absolute;
  right: 1px;
  bottom: 1px;
  width: 10px;
  min-width: 10px;
  max-width: 10px;
  height: 10px;
  min-height: 10px;
  max-height: 10px;
  margin: 0;
  padding: 0;
  border: none;
  pointer-events: none;
  box-sizing: content-box;
}

.qyt-fb-settings,
.qyt-fb-feedback,
.qyt-fb-review {
  all: initial;
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  box-sizing: content-box;
  width: 22px;
  min-width: 22px;
  max-width: 22px;
  height: 22px;
  min-height: 22px;
  max-height: 22px;
  margin: 0;
  border-radius: 50%;
  border: none;
  background: var(--xx-background-color);
  color: var(--xx-c-primary);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  opacity: 0;
  transition: opacity 0.2s ease;
  padding: 0;
  outline: none;
  -webkit-appearance: none;
  appearance: none;
  flex-shrink: 0;
  flex-grow: 0;
  line-height: 1;
  font-family: inherit;
  z-index: 1;

  &:hover {
    background: var(--xx-c-primary);
    color: #fff;
  }
}

/* Keep the hover target continuous through the gaps between action buttons. */
.qyt-fb-hover-bridge {
  all: initial;
  position: absolute;
  top: 100%;
  left: 0;
  width: 100%;
  height: 84px;
  background: transparent;
  pointer-events: auto;
  z-index: 0;
}

/* Settings: 6px below the ball; Feedback: 6px below settings; Review: 6px below feedback */
.qyt-fb-settings {
  top: calc(100% + 6px);
}

.qyt-fb-feedback {
  top: calc(100% + 34px);
}

.qyt-fb-review {
  top: calc(100% + 62px);
}

.qyt-fb-tip {
  all: initial;
  position: absolute;
  bottom: calc(100% + 6px);
  left: 50%;
  transform: translateX(-50%);
  padding: 4px 8px;
  border-radius: 4px;
  background: rgba(0, 0, 0, 0.8);
  color: #fff;
  font-size: 12px;
  line-height: 1.4;
  white-space: nowrap;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.2s ease;
  z-index: 1;
}

#qyt-floating-ball:hover .qyt-fb-settings,
#qyt-floating-ball:hover .qyt-fb-feedback,
#qyt-floating-ball:hover .qyt-fb-review {
  opacity: 1;
}

.qyt-fb-review-toast {
  all: initial;
  position: absolute;
  bottom: calc(100% + 36px);
  box-sizing: border-box;
  width: max-content;
  max-width: 200px;
  padding: 8px 10px;
  border-radius: 6px;
  background: rgba(0, 0, 0, 0.8);
  color: #fff;
  font-size: 12px;
  line-height: 1.4;
  text-align: center;
  white-space: normal;
  pointer-events: none;
  z-index: 2;
}

#qyt-floating-ball.qyt-fb-right .qyt-fb-review-toast {
  right: 0;
}

#qyt-floating-ball.qyt-fb-left .qyt-fb-review-toast {
  left: 0;
}

#qyt-floating-ball.qyt-fb-dragging {
  .qyt-fb-settings,
  .qyt-fb-feedback,
  .qyt-fb-review,
  .qyt-fb-tip {
    opacity: 0 !important;
  }
}
</style>
