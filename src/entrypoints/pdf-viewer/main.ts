import '@/styles/app.scss'
import 'pdfjs-dist/web/pdf_viewer.css'
import './pdf-viewer.css'
import { createApp } from 'vue'
import * as pdfjsLib from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { EventBus, PDFLinkService, PDFViewer } from 'pdfjs-dist/web/pdf_viewer'
import ContentTrans from '@/components/translator/ContentTrans.vue'
import { setUI, handleErrAndWarn } from '@/components/appSetup'
import { geti18nMsg } from '@/utils/share'

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl

document.title = `${geti18nMsg('title')} PDF`

const DEFAULT_PDF =
  'https://raw.githubusercontent.com/mozilla/pdf.js/master/web/compressed.tracemonkey-pldi-09.pdf'

const params = new URLSearchParams(window.location.search)
const pdfUrl = params.get('url') || DEFAULT_PDF

const container = document.getElementById('viewerContainer') as HTMLDivElement
const viewerEl = document.getElementById('viewer') as HTMLDivElement

const eventBus = new EventBus()
const linkService = new PDFLinkService({ eventBus })
const pdfViewer = new PDFViewer({
  container,
  viewer: viewerEl,
  eventBus,
  linkService,
})
linkService.setViewer(pdfViewer)

const pageNumberInput = document.getElementById('pageNumber') as HTMLInputElement
const numPagesLabel = document.getElementById('numPages') as HTMLSpanElement
const scaleLabel = document.getElementById('scaleValue') as HTMLSpanElement

eventBus.on('pagesloaded', (e: any) => {
  numPagesLabel.textContent = `/ ${e.pagesCount}`
  pageNumberInput.max = String(e.pagesCount)
})

eventBus.on('pagechanging', (e: any) => {
  pageNumberInput.value = String(e.pageNumber)
})

eventBus.on('scalechanging', (e: any) => {
  scaleLabel.textContent = `${Math.round(e.scale * 100)}%`
})

document.getElementById('prev')!.addEventListener('click', () => {
  pdfViewer.goToPage(pdfViewer.currentPageNumber - 1)
})
document.getElementById('next')!.addEventListener('click', () => {
  pdfViewer.goToPage(pdfViewer.currentPageNumber + 1)
})
pageNumberInput.addEventListener('change', () => {
  pdfViewer.goToPage(Number(pageNumberInput.value))
})
document.getElementById('zoomIn')!.addEventListener('click', () => {
  pdfViewer.currentScale = Math.min(pdfViewer.currentScale * 1.25, 10)
})
document.getElementById('zoomOut')!.addEventListener('click', () => {
  pdfViewer.currentScale = Math.max(pdfViewer.currentScale / 1.25, 0.1)
})

const openLinkBtn = document.getElementById('open-link') as HTMLButtonElement
openLinkBtn.addEventListener('click', () => {
  const link = window.prompt(geti18nMsg('__enterLink__') || 'PDF URL')
  if (link && link.length > 4) {
    window.location.href = `${window.location.pathname}?url=${encodeURIComponent(link)}`
  }
})

async function loadPdf(url: string) {
  try {
    const loadingTask = pdfjsLib.getDocument({
      url,
      cMapUrl: chrome.runtime.getURL('pdfjs/cmaps/'),
      cMapPacked: true,
      standardFontDataUrl: chrome.runtime.getURL('pdfjs/standard_fonts/'),
      wasmUrl: chrome.runtime.getURL('pdfjs/wasm/'),
      iccUrl: chrome.runtime.getURL('pdfjs/iccs/'),
    })
    loadingTask.onProgress = ({ loaded, total }: any) => {
      if (total > 0) {
        scaleLabel.textContent = `${Math.round((loaded / total) * 100)}%`
      }
    }
    const pdfDoc = await loadingTask.promise
    linkService.setDocument(pdfDoc, null)
    pdfViewer.setDocument(pdfDoc)
  } catch (err) {
    console.error('Failed to load PDF', err)
    viewerEl.textContent = `Failed to load PDF: ${err}`
  }
}

const theApp = createApp(ContentTrans, { mode: 'pdf' })
setUI(theApp)
handleErrAndWarn(theApp)
theApp.mount('#pdf')

loadPdf(pdfUrl)
