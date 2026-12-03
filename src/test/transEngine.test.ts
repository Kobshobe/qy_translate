import { resolveTransEngine } from '@/translator/trans_base'

const storedEngine = () => new Promise<any>(res =>
  chrome.storage.sync.get(['transEngine'], r => res(r.transEngine)))

describe('resolveTransEngine', () => {
  it('resets a built-in engine removed by an upgrade and persists the fix', async () => {
    chrome.storage.sync.set({ transEngine: 'bdTrans__common' })
    expect(await resolveTransEngine()).toBe('bing__common')
    expect(await storedEngine()).toBe('bing__common')
  })

  it('resets a removed domain engine', async () => {
    chrome.storage.sync.set({ transEngine: 'bdDM__medicine' })
    expect(await resolveTransEngine()).toBe('bing__common')
    expect(await storedEngine()).toBe('bing__common')
  })

  it('keeps a supported built-in engine', async () => {
    chrome.storage.sync.set({ transEngine: 'ggTrans__common' })
    expect(await resolveTransEngine()).toBe('ggTrans__common')
    expect(await storedEngine()).toBe('ggTrans__common')
  })

  it('keeps an LLM engine whose config still exists', async () => {
    chrome.storage.sync.set({ transEngine: 'llm__openai_1', llmConfigs: [{ id: 'openai_1' }] })
    expect(await resolveTransEngine()).toBe('llm__openai_1')
    expect(await storedEngine()).toBe('llm__openai_1')
  })

  it('resets an LLM engine whose config was deleted', async () => {
    chrome.storage.sync.set({ transEngine: 'llm__openai_1', llmConfigs: [] })
    expect(await resolveTransEngine()).toBe('bing__common')
    expect(await storedEngine()).toBe('bing__common')
  })

  it('falls back to the default when nothing is stored', async () => {
    chrome.storage.sync.remove('transEngine', () => {})
    expect(await resolveTransEngine()).toBe('bing__common')
  })
})