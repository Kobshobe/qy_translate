import { createShadowRootUi } from 'wxt/utils/content-script-ui/shadow-root'
import { XX_TELEPORT_CONTAINER } from '@/xxui/container'

export default defineContentScript({
  matches: ['<all_urls>'],
  allFrames: true,
  cssInjectionMode: 'ui',
  async main(ctx) {
    await import('../content/trustedTypesShim')
    await import('@/styles/app.scss')
    const { createApp } = await import('vue')
    const { default: app } = await import('../content/components/app.vue')
    const { setUI, handleErrAndWarn } = await import('@/components/appSetup')
    const { setMessageMountRoot } = await import('@/xxui/components/message/message')
    const { setMessageBoxMountRoot } = await import('@/xxui/components/message-box/message-box')

    const ui = await createShadowRootUi(ctx, {
      name: 'qy-translate-ui',
      // 'inline' keeps the container unstyled; the default would stretch it
      // fixed over the viewport and swallow all page mouse events.
      position: 'inline',
      onMount(container) {
        setMessageMountRoot(container)
        setMessageBoxMountRoot(container)
        const theApp = createApp(app)
        theApp.provide(XX_TELEPORT_CONTAINER, container)
        handleErrAndWarn(theApp)
        setUI(theApp)
        theApp.mount(container)
        return theApp
      },
      onRemove(theApp) {
        theApp?.unmount()
      },
    })
    ui.mount()
  },
})