export default defineUnlistedScript(async () => {
  await import('@/styles/app.scss')
  const { createApp } = await import('vue')
  const { default: PDFContentTrans } = await import('../pdf_viewer/PDFContentTrans.vue')
  const { setUI, handleErrAndWarn } = await import('@/components/appSetup')

  const theApp = createApp(PDFContentTrans)
  setUI(theApp)
  handleErrAndWarn(theApp)
  theApp.mount('#pdf')
})