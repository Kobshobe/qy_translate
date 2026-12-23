import { afterEach, describe, expect, it, vi } from 'vitest'
import { apiWrap } from '@/utils/apiWithPort'
import { BATCH_SEP } from '@/translator/batch'
import { getCatalogModels, getLLMReasoningLevels, llmProviders, resolveLLMModel } from '@/translator/llmProviders'
import { requestLLMTranslation } from '@/translator/llmTool'

const savedConfig = {
  id: 'openai_existing',
  provider: 'openai',
  name: 'Existing translator',
  apiUrl: 'https://proxy.example/v1/',
  apiKey: 'test-key',
  model: 'existing-model',
  customPrompt: 'Use a formal tone.',
}

function completionResponse(delta: object, finishReason = 'tool_calls') {
  const chunks = [
    { index: 0, delta: { role: 'assistant', ...delta }, finish_reason: null },
    { index: 0, delta: {}, finish_reason: finishReason },
  ].map(choice => `data: ${JSON.stringify({
    id: 'chatcmpl-test',
    object: 'chat.completion.chunk',
    created: 0,
    model: savedConfig.model,
    choices: [choice],
  })}\n\n`).join('')
  return new Response(chunks + 'data: [DONE]\n\n', {
    headers: { 'Content-Type': 'text/event-stream' },
  })
}

function mockCompletion(delta: object, finishReason = 'tool_calls') {
  const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(completionResponse(delta, finishReason))
  vi.stubGlobal('fetch', fetch)
  return fetch
}

function toolCall(translations: unknown, name = 'submit_translation') {
  return {
    tool_calls: [{
      index: 0,
      id: 'call-test',
      type: 'function',
      function: { name, arguments: JSON.stringify({ translations }) },
    }],
  }
}

afterEach(() => vi.unstubAllGlobals())

describe('pi-ai catalog and saved endpoints', () => {
  it('uses pi-ai metadata and its native adapter for a catalog model', () => {
    expect(llmProviders.map(provider => provider.id)).toEqual(expect.arrayContaining(['openai', 'anthropic', 'google']))
    const model = getCatalogModels('google')[0]
    expect(resolveLLMModel({ ...savedConfig, apiUrl: undefined, provider: 'google', model: model.id })).toBe(model)
    expect(model.api).toBe('google-generative-ai')
  })

  it('keeps the legacy Anthropic base path for the SDK to append /v1/messages', () => {
    expect(resolveLLMModel({ ...savedConfig, apiUrl: 'https://proxy.example/anthropic/v1/messages' }))
      .toMatchObject({ api: 'anthropic-messages', baseUrl: 'https://proxy.example/anthropic' })
  })
})

describe('LLM translation tool', () => {
  const qwenConfig = { ...savedConfig, provider: 'qwen-token-plan', model: 'qwen3.6-flash' }

  it('only offers Off for reasoning models that support it', () => {
    expect(getLLMReasoningLevels(resolveLLMModel(savedConfig))).toEqual([])
    expect(getLLMReasoningLevels(resolveLLMModel({ ...qwenConfig, apiUrl: undefined }))).toContain('off')
    expect(getLLMReasoningLevels(resolveLLMModel({ ...qwenConfig, apiUrl: undefined, model: 'glm-5.2' })))
      .not.toContain('off')
  })

  it.each([undefined, 'off', 'low'] as const)('maps Qwen thinking to the streaming request for %s', async reasoning => {
    const config = {
      ...qwenConfig,
      apiUrl: 'https://token-plan.maas.qwencloudapi.com/compatible-mode/v1',
      reasoning,
    }
    const fetch = mockCompletion(toolCall(['Bonjour']))
    await expect(requestLLMTranslation(config, ['Hello'], 'English', 'French'))
      .resolves.toEqual({ translations: ['Bonjour'], mode: 'tool' })
    const body = JSON.parse(fetch.mock.calls[0][1]?.body as string)
    expect(body.stream).toBe(true)
    expect(body.enable_thinking).toBe(reasoning === undefined ? undefined : reasoning === 'low')
  })

  it.each([
    [undefined, 'openai-completions', { reasoning_effort: 'low' }],
    ['https://api.deepseek.com/anthropic/v1', 'anthropic-messages', { output_config: { effort: 'low' } }],
  ] as const)('sends the selected reasoning effort through pi-ai for %s', async (apiUrl, api, expected) => {
    const config = { ...savedConfig, provider: 'deepseek', apiUrl, model: 'deepseek-flash', reasoning: 'low' as const }
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(new Response('{}', { status: 401 }))
    vi.stubGlobal('fetch', fetch)
    expect(resolveLLMModel(config)?.api).toBe(api)
    await expect(requestLLMTranslation(config, ['Hello.'], 'English', 'Spanish')).rejects.toThrow()
    expect(JSON.parse(fetch.mock.calls[0][1]?.body as string)).toMatchObject(expected)
  })

  it('sends batch segments as an array and keeps translations in order', async () => {
    const fetch = mockCompletion(toolCall(['Bonjour', 'Au revoir']))
    const segments = ['Hello' + BATCH_SEP + ' there', 'Goodbye']

    await expect(requestLLMTranslation(savedConfig, segments, 'English', 'French'))
      .resolves.toEqual({ translations: ['Bonjour', 'Au revoir'], mode: 'tool' })

    const [url, request] = fetch.mock.calls[0]
    expect(String(url)).toBe('https://proxy.example/v1/chat/completions')
    const body = JSON.parse(request?.body as string)
    expect(body.model).toBe(savedConfig.model)
    expect(body.messages[0].content).toContain(savedConfig.customPrompt)
    expect(JSON.parse(body.messages[1].content)).toEqual(segments)
    expect(body.tools[0].function.name).toBe('submit_translation')
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('still requires an API key for catalog providers', async () => {
    const model = getCatalogModels('openai')[0]
    await expect(requestLLMTranslation({ ...savedConfig, apiUrl: undefined, model: model.id, apiKey: '' }, ['Hello'], 'English', 'French'))
      .rejects.toThrow('Missing LLM model or API key')
  })

  it.each([
    ['wrong tool', toolCall(['Bonjour'], 'other')],
    ['wrong count', toolCall(['Bonjour', 'Au revoir'])],
    ['empty translation', toolCall([' '])],
    ['non-string translation', toolCall([123])],
  ])('rejects %s', async (_description, delta) => {
    mockCompletion(delta)
    await expect(requestLLMTranslation(savedConfig, ['Hello'], 'English', 'French'))
      .rejects.toThrow('invalid translation tool call')
  })

  it('rejects a truncated response even when it contains a complete tool call', async () => {
    mockCompletion(toolCall(['Bonjour']), 'length')
    await expect(requestLLMTranslation(savedConfig, ['Hello'], 'English', 'French'))
      .rejects.toThrow('did not complete')
  })

  it('skips tool calls when the saved switch is off', async () => {
    const config = { ...savedConfig, toolCallingEnabled: false }
    const fetch = vi.fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(completionResponse({ content: '["Bonjour"]' }, 'stop'))
      .mockResolvedValueOnce(completionResponse({ content: '["Bonjour","Au revoir"]' }, 'stop'))
    vi.stubGlobal('fetch', fetch)

    await expect(requestLLMTranslation(config, ['Hello'], 'English', 'French'))
      .resolves.toEqual({ translations: ['Bonjour'], mode: 'text' })
    await expect(requestLLMTranslation(config, ['Hello', 'Goodbye'], 'English', 'French'))
      .resolves.toEqual({ translations: ['Bonjour', 'Au revoir'], mode: 'text' })

    const [single, batch] = fetch.mock.calls.map(([, request]) => JSON.parse(request?.body as string))
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(single.tools).toBeUndefined()
    expect(batch.tools).toBeUndefined()
    expect(single.messages[0].content).toBe(batch.messages[0].content)
    expect(JSON.parse(single.messages[1].content)).toEqual(['Hello'])
    expect(JSON.parse(batch.messages[1].content)).toEqual(['Hello', 'Goodbye'])
  })

  it('does not retry tool-call errors when the switch is on', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(
      new Response(JSON.stringify({ error: { message: 'This model does not support tools' } }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      })
    )
    vi.stubGlobal('fetch', fetch)

    await expect(requestLLMTranslation(savedConfig, ['Hello'], 'English', 'French')).rejects.toThrow('did not complete')
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(JSON.parse(fetch.mock.calls[0][1]?.body as string).tools).toBeDefined()
  })

  it('requires a tool call when the switch is on', async () => {
    const fetch = mockCompletion({ content: '["Bonjour"]' }, 'stop')
    await expect(requestLLMTranslation(savedConfig, ['Hello'], 'English', 'French'))
      .rejects.toThrow('invalid translation tool call')
    expect(fetch).toHaveBeenCalledTimes(1)
  })

})

describe('background LLM page translation', () => {
  const engine = `llm__${savedConfig.id}`
  const request = {
    type: 'pageTransBatch',
    id: 7,
    texts: ['Hello', 'Goodbye'],
    from: 'en',
    to: 'fr',
  }

  it('uses the saved default LLM engine and sends one tool request for the batch', async () => {
    await chrome.storage.sync.set({ llmConfigs: [savedConfig], transEngine: engine })
    const fetch = mockCompletion(toolCall(['Bonjour', 'Au revoir']))
    const port = { postMessage: vi.fn() }
    await apiWrap.pageTrans(request, port)
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(port.postMessage).toHaveBeenCalledWith({ id: 7, texts: ['Bonjour', 'Au revoir'], error: null })
  })

  it('rejects the whole group when the model drops a segment', async () => {
    await chrome.storage.sync.set({ llmConfigs: [savedConfig] })
    mockCompletion(toolCall(['Bonjour']))
    const port = { postMessage: vi.fn() }
    await apiWrap.pageTrans({ ...request, engine }, port)
    expect(port.postMessage).toHaveBeenCalledWith({ id: 7, texts: [], error: '__transReqErr__' })
  })
})
