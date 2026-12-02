export default defineContentScript({
  matches: ['<all_urls>'],
  allFrames: true,
  cssInjectionMode: 'manifest',
  async main() {
    await import('@/styles/app.scss')
    await import('../content/trustedTypesShim')
    const { createApp } = await import('vue')
    const { default: app } = await import('../content/components/app.vue')
    const { setUI, handleErrAndWarn } = await import('@/components/appSetup')

    const id = 'phraseJoinewrskdfdswerhnyikyofd'
    const div = document.createElement('div')
    div.id = id
    document.body?.appendChild(div)

    const theApp = createApp(app)
    handleErrAndWarn(theApp)
    setUI(theApp)
    theApp.mount('#' + id)
  },
})