/**
 * Unit tests for the extracted translator hook modules: UI state (toast/dialog),
 * language config actions, edit-trigger language resolution, and TTS dispatch.
 * Port-backed flows are covered by the pageTrans suites; here we test the pure
 * decision logic against the chrome mock from setup.ts.
 */
import { baseTransHook, transHook } from '@/hook/translatorHook'
import { Find } from '@/interface/trans'

function makeBase() {
  const base = baseTransHook('popup', 'editing')
  base.C = {
    ...base.C,
    mode: 'profession',
    fromLang: 'en',
    toLang: 'zh-CN',
    mainLang: 'zh-CN',
    secondLang: 'en',
    keyDownTrans: 'Enter',
  } as any
  return base
}

describe('toast / dialog', () => {
  it('shows an i18n toast and auto-hides it', async () => {
    const base = makeBase()
    base.toast.showToast({ type: 'i18n', message: 'copyOK', duration: 20 })
    expect(base.toast.show).toBe(true)
    expect(base.toast.msg).toBe(chrome.i18n.getMessage('copyOK'))
    await new Promise(r => setTimeout(r, 40))
    expect(base.toast.show).toBe(false)
  })

  it('dialog falls back to the gotIt cancel label', () => {
    const base = makeBase()
    base.dialog.showDialog({ type: 'i18n', message: 'copyOK' } as any)
    expect(base.dialog.show).toBe(true)
    expect(base.dialog.cancelText).toBe(chrome.i18n.getMessage('__gotIt__'))
  })
})

describe('language config actions', () => {
  it('refuses to exchange when either side is auto', () => {
    const base = makeBase()
    base.C.fromLang = 'auto'
    base.exchangeLang()
    expect(base.C.fromLang).toBe('auto')
    expect(base.C.toLang).toBe('zh-CN')
    expect(base.toast.show).toBe(true)
  })

  it('swaps concrete languages', () => {
    const base = makeBase()
    base.exchangeLang()
    expect(base.C.fromLang).toBe('zh-CN')
    expect(base.C.toLang).toBe('en')
  })
})

describe('editHook.trans language resolution', () => {
  it('resolves __auto__ target to mainLang when source differs', () => {
    const base = makeBase()
    base.C.toLang = '__auto__'
    base.E.editingText = 'hello'
    base.E.trans()
    expect(base.bridge.editTrans.from).toBe('en')
    expect(base.bridge.editTrans.to).toBe('zh-CN')
    expect(base.findStatus).toBe('editLoading')
  })

  it('falls back to secondLang when source equals mainLang', () => {
    const base = makeBase()
    base.C.fromLang = 'zh-CN'
    base.C.toLang = '__auto__'
    base.E.editingText = '你好'
    base.E.trans()
    expect(base.bridge.editTrans.to).toBe('en')
  })

  it('leaves languages unset in simple mode', () => {
    const base = makeBase()
    base.C.mode = 'simple'
    base.E.editingText = 'hello'
    base.E.trans()
    expect(base.bridge.editTrans.from).toBeUndefined()
    expect(base.bridge.editTrans.to).toBeUndefined()
  })

  it('ignores whitespace-only input', () => {
    const base = makeBase()
    base.E.editingText = '  \n '
    base.E.trans()
    expect(base.bridge.editTrans).toBeUndefined()
  })
})

describe('getTTS dispatch', () => {
  function makeTranslator() {
    const base = makeBase()
    const t = transHook(base)
    t.find = new Find('hello world')
    t.find.result = {
      text: '你好，世界 & 朋友 #1',
      resultFrom: 'en',
      resultTo: 'zh-CN',
      engine: 'bing__common',
    } as any
    const sent: any[] = []
    const fakeIframe = { contentWindow: { postMessage: (m: any) => sent.push(m) } }
    ;(t as any).fromIframe = fakeIframe
    ;(t as any).toIframe = fakeIframe
    return { t, sent }
  }

  it('plays the source text with the detected source language', () => {
    const { t, sent } = makeTranslator()
    t.getTTS('from', 'id-1')
    expect(sent[0].src).toContain('lan=en')
    expect(sent[0].src).toContain('text=hello%20world')
    expect(sent[0].id).toBe('id-1')
  })

  it('plays the result text URL-encoded so & and # survive', () => {
    const { t, sent } = makeTranslator()
    t.getTTS('to', 'id-2')
    expect(sent[0].src).toContain('lan=zh')
    expect(sent[0].src).toContain('%26')
    expect(sent[0].src).toContain('%231')
    expect(new URL(sent[0].src).searchParams.get('text')).toBe('你好，世界 & 朋友 #1')
  })

  it('does nothing without a result', () => {
    const { t, sent } = makeTranslator()
    t.find.result = undefined
    t.getTTS('to', 'id-3')
    expect(sent).toHaveLength(0)
  })
})

describe('subTranslator state', () => {
  it('init resets selection state', () => {
    const base = makeBase()
    const t = transHook(base)
    t.subTranslator.status = 'result'
    t.subTranslator.selectText = 'abc'
    t.subTranslator.isLoading = true
    t.subTranslator.init()
    expect(t.subTranslator.status).toBe('hide')
    expect(t.subTranslator.selectText).toBe('')
    expect(t.subTranslator.isLoading).toBe(false)
  })

  it('afterMark hides the panel unless a result is showing', () => {
    const base = makeBase()
    const t = transHook(base)
    t.subTranslator.status = 'loading'
    t.subTranslator.afterMark(true)
    expect(t.canReduceMark).toBe(true)
    expect(t.subTranslator.status).toBe('hide')
    t.subTranslator.status = 'result'
    t.subTranslator.afterMark(false)
    expect(t.subTranslator.status).toBe('result')
  })
})