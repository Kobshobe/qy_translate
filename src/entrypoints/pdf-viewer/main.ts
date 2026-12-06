import '@/styles/app.scss'
import 'pdfjs-dist/web/pdf_viewer.css'
import './pdf-viewer.css'
import { createApp, h } from 'vue'
import * as pdfjsLib from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import {
  DownloadManager,
  EventBus,
  FindState,
  PDFFindController,
  PDFLinkService,
  PDFViewer,
  ProgressBar,
} from 'pdfjs-dist/web/pdf_viewer'
import ContentTrans from '@/components/translator/ContentTrans.vue'
import OpenLinkDialog from './OpenLinkDialog.vue'
import { setUI, handleErrAndWarn } from '@/components/appSetup'
import { geti18nMsg } from '@/utils/share'
import iconSidebar from 'pdfjs-dist/web/images/toolbarButton-viewsManagerToggle.svg?url'
import iconSearch from 'pdfjs-dist/web/images/toolbarButton-search.svg?url'
import iconPageUp from 'pdfjs-dist/web/images/toolbarButton-pageUp.svg?url'
import iconPageDown from 'pdfjs-dist/web/images/toolbarButton-pageDown.svg?url'
import iconZoomOut from 'pdfjs-dist/web/images/toolbarButton-zoomOut.svg?url'
import iconZoomIn from 'pdfjs-dist/web/images/toolbarButton-zoomIn.svg?url'
import iconOpenFile from 'pdfjs-dist/web/images/toolbarButton-openFile.svg?url'
import iconPrint from 'pdfjs-dist/web/images/toolbarButton-print.svg?url'
import iconDownload from 'pdfjs-dist/web/images/toolbarButton-download.svg?url'
import iconFindPrev from 'pdfjs-dist/web/images/findbarButton-previous.svg?url'
import iconFindNext from 'pdfjs-dist/web/images/findbarButton-next.svg?url'
import iconThumbnail from 'pdfjs-dist/web/images/toolbarButton-viewThumbnail.svg?url'
import iconOutline from 'pdfjs-dist/web/images/toolbarButton-viewOutline.svg?url'

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl

document.title = `${geti18nMsg('title')} PDF`

const DEFAULT_PDF =
  'https://raw.githubusercontent.com/mozilla/pdf.js/master/web/compressed.tracemonkey-pldi-09.pdf'

const $ = (id: string) => document.getElementById(id)!

const container = $('viewerContainer') as HTMLDivElement
const viewerEl = $('viewer') as HTMLDivElement

const eventBus = new EventBus()
const linkService = new PDFLinkService({ eventBus })
const findController = new PDFFindController({ linkService, eventBus })
const pdfViewer = new PDFViewer({
  container,
  viewer: viewerEl,
  eventBus,
  linkService,
  findController,
})
linkService.setViewer(pdfViewer)

const loadingBar = new ProgressBar($('loadingBar'))
const downloadManager = new DownloadManager()

const pageNumberInput = $('pageNumber') as HTMLInputElement
const numPagesLabel = $('numPages')
const scaleSelect = $('scaleSelect') as HTMLSelectElement
const customScaleOption = $('customScaleOption') as HTMLOptionElement
const sidebar = $('sidebar')
const thumbnailView = $('thumbnailView')
const outlineView = $('outlineView')
const findbar = $('findbar')
const findInput = $('findInput') as HTMLInputElement
const findCount = $('findCount')
const fileInput = $('fileInput') as HTMLInputElement

const ICONS: Record<string, string> = {
  sidebarToggle: iconSidebar,
  viewFind: iconSearch,
  prev: iconPageUp,
  next: iconPageDown,
  zoomOut: iconZoomOut,
  zoomIn: iconZoomIn,
  openFile: iconOpenFile,
  print: iconPrint,
  download: iconDownload,
  findPrev: iconFindPrev,
  findNext: iconFindNext,
  tabThumbnails: iconThumbnail,
  tabOutline: iconOutline,
}
for (const [id, url] of Object.entries(ICONS)) {
  $(id).style.setProperty('--icon', `url("${url}")`)
}

const TITLES: Record<string, string> = {
  sidebarToggle: '__pdfToggleSidebar__',
  viewFind: '__pdfFind__',
  prev: '__pdfPreviousPage__',
  next: '__pdfNextPage__',
  zoomOut: '__pdfZoomOut__',
  zoomIn: '__pdfZoomIn__',
  openFile: '__pdfOpenFile__',
  'open-link': '__openRemotePDF__',
  print: '__pdfPrint__',
  download: '__pdfDownload__',
  rotateCcw: '__pdfRotateCcw__',
  rotateCw: '__pdfRotateCw__',
  findPrev: '__pdfFindPrevious__',
  findNext: '__pdfFindNext__',
  findClose: '__pdfCloseFind__',
  tabThumbnails: '__pdfThumbnails__',
  tabOutline: '__pdfOutline__',
}
for (const [id, key] of Object.entries(TITLES)) {
  const label = geti18nMsg(key)
  $(id).title = label
  $(id).setAttribute('aria-label', label)
}

const SCALE_LABELS: Record<string, string> = {
  auto: '__pdfZoomAuto__',
  'page-actual': '__pdfZoomActual__',
  'page-fit': '__pdfZoomFit__',
  'page-width': '__pdfZoomWidth__',
}
for (const [value, key] of Object.entries(SCALE_LABELS)) {
  scaleSelect.querySelector(`option[value="${value}"]`)!.textContent = geti18nMsg(key)
}
findInput.placeholder = geti18nMsg('__pdfFind__')

let pdfDoc: any = null
let currentFileName = 'document.pdf'
let thumbsBuilt = false
let outlineBuilt = false
let thumbObserver: IntersectionObserver | null = null

function buildThumbnails() {
  const doc = pdfDoc
  thumbnailView.innerHTML = ''
  thumbObserver?.disconnect()
  thumbObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) renderThumbnail(entry.target as HTMLElement, doc)
      }
    },
    { root: thumbnailView, rootMargin: '200px' },
  )
  for (let i = 1; i <= doc.numPages; i++) {
    const item = document.createElement('div')
    item.className = 'thumbnail'
    item.dataset.page = String(i)
    const canvas = document.createElement('canvas')
    const label = document.createElement('div')
    label.className = 'thumb-label'
    label.textContent = String(i)
    item.append(canvas, label)
    item.addEventListener('click', () => {
      pdfViewer.currentPageNumber = i
    })
    thumbnailView.append(item)
    thumbObserver.observe(item)
  }
}

async function renderThumbnail(item: HTMLElement, doc: any) {
  if (item.dataset.rendered || doc !== pdfDoc) return
  item.dataset.rendered = '1'
  const page = await doc.getPage(Number(item.dataset.page))
  if (doc !== pdfDoc) return
  const base = page.getViewport({ scale: 1 })
  const viewport = page.getViewport({ scale: 160 / base.width })
  const canvas = item.querySelector('canvas') as HTMLCanvasElement
  canvas.width = Math.floor(viewport.width)
  canvas.height = Math.floor(viewport.height)
  await page.render({ canvasContext: canvas.getContext('2d')!, viewport }).promise
}

async function buildOutline() {
  const doc = pdfDoc
  outlineView.innerHTML = ''
  const outline = await doc.getOutline()
  if (doc !== pdfDoc) return
  if (!outline?.length) {
    const empty = document.createElement('div')
    empty.className = 'empty'
    empty.textContent = geti18nMsg('__pdfNoOutline__')
    outlineView.append(empty)
    return
  }
  const build = (items: any[], parent: HTMLElement) => {
    const ul = document.createElement('ul')
    for (const item of items) {
      const li = document.createElement('li')
      const a = document.createElement('a')
      a.textContent = item.title
      a.addEventListener('click', () => linkService.goToDestination(item.dest))
      li.append(a)
      if (item.items?.length) build(item.items, li)
      ul.append(li)
    }
    parent.append(ul)
  }
  build(outline, outlineView)
}

function ensureThumbnails() {
  if (!thumbsBuilt && pdfDoc) {
    thumbsBuilt = true
    buildThumbnails()
  }
}

function ensureOutline() {
  if (!outlineBuilt && pdfDoc) {
    outlineBuilt = true
    buildOutline()
  }
}

function selectSidebarTab(thumbnails: boolean) {
  $('tabThumbnails').classList.toggle('active', thumbnails)
  $('tabOutline').classList.toggle('active', !thumbnails)
  thumbnailView.hidden = !thumbnails
  outlineView.hidden = thumbnails
  if (thumbnails) ensureThumbnails()
  else ensureOutline()
}

$('sidebarToggle').addEventListener('click', () => {
  sidebar.hidden = !sidebar.hidden
  if (!sidebar.hidden) selectSidebarTab(!thumbnailView.hidden)
})
$('tabThumbnails').addEventListener('click', () => selectSidebarTab(true))
$('tabOutline').addEventListener('click', () => selectSidebarTab(false))

eventBus.on('pagesloaded', (e: any) => {
  numPagesLabel.textContent = `/ ${e.pagesCount}`
  pageNumberInput.max = String(e.pagesCount)
})

eventBus.on('pagechanging', (e: any) => {
  pageNumberInput.value = String(e.pageNumber)
  for (const el of thumbnailView.children) {
    el.classList.toggle('active', Number((el as HTMLElement).dataset.page) === e.pageNumber)
  }
  ;(thumbnailView.querySelector('.thumbnail.active') as HTMLElement | null)?.scrollIntoView({
    block: 'nearest',
  })
})

pageNumberInput.addEventListener('change', () => {
  pdfViewer.currentPageNumber = Number(pageNumberInput.value)
})
$('prev').addEventListener('click', () => {
  pdfViewer.currentPageNumber = pdfViewer.currentPageNumber - 1
})
$('next').addEventListener('click', () => {
  pdfViewer.currentPageNumber = pdfViewer.currentPageNumber + 1
})

$('zoomIn').addEventListener('click', () => {
  pdfViewer.currentScale = Math.min(pdfViewer.currentScale * 1.25, 10)
})
$('zoomOut').addEventListener('click', () => {
  pdfViewer.currentScale = Math.max(pdfViewer.currentScale / 1.25, 0.1)
})
scaleSelect.addEventListener('change', () => {
  if (scaleSelect.value !== 'custom') pdfViewer.currentScaleValue = scaleSelect.value
})
eventBus.on('scalechanging', (e: any) => {
  const preset = e.presetValue ?? String(e.scale)
  const option = Array.from(scaleSelect.options).find((o) => o.value === preset && !o.hidden)
  if (option) {
    scaleSelect.value = option.value
  } else {
    customScaleOption.textContent = `${Math.round(e.scale * 100)}%`
    scaleSelect.value = 'custom'
  }
})

$('rotateCcw').addEventListener('click', () => {
  pdfViewer.pagesRotation = (pdfViewer.pagesRotation + 270) % 360
})
$('rotateCw').addEventListener('click', () => {
  pdfViewer.pagesRotation = (pdfViewer.pagesRotation + 90) % 360
})

function dispatchFind(type: string, findPrevious = false) {
  eventBus.dispatch('find', {
    type,
    query: findInput.value,
    phraseSearch: true,
    caseSensitive: false,
    entireWord: false,
    highlightAll: true,
    findPrevious,
  })
}

function openFind() {
  findbar.hidden = false
  findInput.focus()
  findInput.select()
}

function closeFind() {
  findbar.hidden = true
  findInput.classList.remove('not-found')
  findCount.textContent = ''
  eventBus.dispatch('findbarclose', {})
}

$('viewFind').addEventListener('click', openFind)
findInput.addEventListener('input', () => dispatchFind(''))
$('findPrev').addEventListener('click', () => dispatchFind('again', true))
$('findNext').addEventListener('click', () => dispatchFind('again', false))
$('findClose').addEventListener('click', closeFind)
function updateFindCount(matchesCount: { current: number; total: number }) {
  findCount.textContent = `${matchesCount.current} / ${matchesCount.total}`
}
eventBus.on('updatefindmatchescount', (e: any) => updateFindCount(e.matchesCount))
eventBus.on('updatefindcontrolstate', (e: any) => {
  updateFindCount(e.matchesCount)
  findInput.classList.toggle('not-found', e.state === FindState.NOT_FOUND)
})

window.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
    e.preventDefault()
    openFind()
  } else if (e.key === 'Escape' && !findbar.hidden) {
    closeFind()
  }
})

let printing = false
$('print').addEventListener('click', async () => {
  if (!pdfDoc || printing) return
  printing = true
  const printContainer = $('printContainer')
  try {
    printContainer.innerHTML = ''
    for (let i = 1; i <= pdfDoc.numPages; i++) {
      const page = await pdfDoc.getPage(i)
      const rotation = pdfViewer.pagesRotation
      const cssViewport = page.getViewport({ scale: 96 / 72, rotation })
      const renderViewport = page.getViewport({ scale: 2, rotation })
      const canvas = document.createElement('canvas')
      canvas.width = Math.floor(renderViewport.width)
      canvas.height = Math.floor(renderViewport.height)
      canvas.style.width = `${cssViewport.width}px`
      canvas.style.height = `${cssViewport.height}px`
      await page.render({ canvasContext: canvas.getContext('2d')!, viewport: renderViewport }).promise
      printContainer.append(canvas)
    }
    window.print()
  } finally {
    printContainer.innerHTML = ''
    printing = false
  }
})

$('download').addEventListener('click', async () => {
  if (!pdfDoc) return
  downloadManager.downloadData(await pdfDoc.getData(), currentFileName, 'application/pdf')
})

$('openFile').addEventListener('click', () => fileInput.click())
fileInput.addEventListener('change', async () => {
  const file = fileInput.files?.[0]
  if (!file) return
  currentFileName = file.name
  await loadPdf({ data: await file.arrayBuffer() })
  fileInput.value = ''
})

function resetSidebar() {
  thumbsBuilt = false
  outlineBuilt = false
  thumbObserver?.disconnect()
  thumbnailView.innerHTML = ''
  outlineView.innerHTML = ''
  if (!sidebar.hidden) selectSidebarTab(!thumbnailView.hidden)
}

function readFileUrl(url: string): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('GET', url)
    xhr.responseType = 'arraybuffer'
    xhr.onload = () => {
      if (xhr.response?.byteLength) resolve(xhr.response)
      else reject(new Error(`file read status ${xhr.status}`))
    }
    xhr.onerror = () => reject(new Error('file access blocked'))
    xhr.send()
  })
}

async function loadPdf(source: { url: string } | { data: ArrayBuffer }) {
  const isFileUrl = 'url' in source && source.url.startsWith('file:')
  try {
    loadingBar.show()
    const resolved = isFileUrl ? { data: await readFileUrl((source as { url: string }).url) } : source
    const loadingTask = pdfjsLib.getDocument({
      ...resolved,
      cMapUrl: chrome.runtime.getURL('pdfjs/cmaps/'),
      cMapPacked: true,
      standardFontDataUrl: chrome.runtime.getURL('pdfjs/standard_fonts/'),
      wasmUrl: chrome.runtime.getURL('pdfjs/wasm/'),
      iccUrl: chrome.runtime.getURL('pdfjs/iccs/'),
    })
    loadingTask.onProgress = ({ loaded, total }: any) => {
      loadingBar.percent = total > 0 ? Math.min(100, Math.round((loaded / total) * 100)) : NaN
    }
    const doc = await loadingTask.promise
    pdfDoc = doc
    linkService.setDocument(doc, null)
    pdfViewer.setDocument(doc)
    closeFind()
    resetSidebar()
  } catch (err) {
    console.error('Failed to load PDF', err)
    viewerEl.textContent = isFileUrl
      ? geti18nMsg('__pdfLocalFileHint__')
      : `Failed to load PDF: ${err}`
  } finally {
    loadingBar.hide()
  }
}

function fileNameFromUrl(url: string) {
  try {
    const name = decodeURIComponent(new URL(url).pathname.split('/').pop() || '')
    return name.toLowerCase().endsWith('.pdf') ? name : 'document.pdf'
  } catch {
    return 'document.pdf'
  }
}

const theApp = createApp({
  render: () => [h(ContentTrans, { mode: 'pdf' }), h(OpenLinkDialog)],
})
setUI(theApp)
handleErrAndWarn(theApp)
theApp.mount('#pdf')

const pdfUrl = new URLSearchParams(window.location.search).get('url') || DEFAULT_PDF
currentFileName = fileNameFromUrl(pdfUrl)
loadPdf({ url: pdfUrl })