/**
 * Regression tests for the translation failure path: silent single retry,
 * fail panel (the legacy engine-switch dialog died on a self-assigned gate),
 * stale-response discard, and engine pick with opt-in persistence.
 * Uses a controllable fake port instead of the setup's apiWrap-backed one.
 */
import { baseTransHook, transHook } from '@/hook/translatorHook'

const engineFail = {
  err: '__transReqErr__',
  dialogMsg: { message: '__transReqErr__', type: 'i18n' }
}

async function makeFlow() {
  chrome.storage.sync.set({
    transEngine: 'bing__common', mode: 'profession',
    fromLang: 'en', toLang: 'zh-CN', mainLang: 'zh-CN', secondLang: 'en'
  })
  const sends: any[] = []
  const ports: any[] = []
  const realConnect = chrome.runtime.connect
  chrome.runtime.connect = (({ name }: any) => {
    const port: any = {
      name,
      cb: null,
      onMessage: { addListener(cb: any) { port.cb = cb } },
      postMessage(msg: any) { sends.push(msg); ports.push(port) }
    }
    return port
  }) as any

  const base = baseTransHook('popup', 'editing')
  const t = transHook(base)
  const tick = () => new Promise(r => setTimeout(r, 0))
  await tick()
  const respond = (i: number, patch: any) => ports[i].cb({ req: sends[i].req, ...patch })
  const restore = () => { chrome.runtime.connect = realConnect }
  const storedEngine = () => new Promise<string>(res =>
    chrome.storage.sync.get(['transEngine'], r => res(r.transEngine)))
  return { base, t, sends, respond, restore, tick, storedEngine }
}

const info = { text: 'hello', type: 'popup_enter', findStatus: 'reLoading' } as any

describe('transFlow failure path', () => {
  let flow: Awaited<ReturnType<typeof makeFlow>>
  beforeEach(async () => { flow = await makeFlow() })
  afterEach(() => flow.restore())

  it('re-issues the request once on first engine failure, without error UI', async () => {
    const { t, sends, respond } = flow
    await t.trans(info)
    respond(0, engineFail)
    expect(sends).toHaveLength(2)
    expect(sends[1].req.retried).toBe(true)
    expect(sends[1].req.text).toBe('hello')
    expect(sends[1].req.engine).toBe(sends[0].req.engine)
    expect(t.fail.show).toBe(false)
    expect(flow.base.toast.show).toBe(false)
    expect(flow.base.dialog.show).toBe(false)
  })

  it('opens the fail panel after the retry fails, even with options.engine set', async () => {
    const { t, sends, respond } = flow
    t.options.engine = 'bing__common'
    await t.trans(info)
    respond(0, engineFail)
    respond(1, engineFail)
    expect(sends).toHaveLength(2)
    expect(t.fail.show).toBe(true)
    expect(t.fail.info?.text).toBe('hello')
    expect(flow.base.dialog.show).toBe(false)
  })

  it('discards stale responses without retrying or opening the panel', async () => {
    const { t, sends, respond } = flow
    await t.trans(info)
    await t.trans({ ...info, text: 'newer' })
    respond(0, engineFail)
    expect(sends).toHaveLength(2)
    expect(t.fail.show).toBe(false)
  })

  it('keeps the toast for sub-translations', () => {
    const { t, base } = flow
    t.handleWebErr({ req: { id: base.transID, type: 'sub' }, ...engineFail } as any)
    expect(base.toast.show).toBe(true)
    expect(t.fail.show).toBe(false)
  })

  it('re-translates with the picked engine and persists only when opted in', async () => {
    const { t, sends, respond, storedEngine } = flow
    await t.trans(info)
    respond(0, engineFail)
    respond(1, engineFail)

    t.fail.engine = 'ggTrans__common'
    t.fail.persist = false
    t.fail.choose()
    expect(sends).toHaveLength(3)
    expect(sends[2].req.engine).toBe('ggTrans__common')
    expect(sends[2].req.retried).toBe(true)
    expect(t.fail.show).toBe(false)
    expect(await storedEngine()).toBe('bing__common')

    respond(2, engineFail)
    expect(t.fail.show).toBe(true)
    t.fail.engine = 'llm__cfg1'
    t.fail.persist = true
    t.fail.choose()
    expect(sends[3].req.engine).toBe('llm__cfg1')
    expect(await storedEngine()).toBe('llm__cfg1')
  })

  it('edit flow issues a finite number of requests on repeated failures', async () => {
    const { base, t, sends, respond, tick } = flow
    base.E.editingText = 'hello'
    base.E.trans()
    await tick()
    expect(sends).toHaveLength(1)
    respond(0, engineFail)
    await tick()
    respond(1, engineFail)
    await tick()
    expect(sends).toHaveLength(2)
    expect(t.fail.show).toBe(true)
  })
})
