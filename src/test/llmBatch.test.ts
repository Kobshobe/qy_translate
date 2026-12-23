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

  it.each([
    [400, 'This model does not support tools'],
    [500, 'tools param requires --jinja flag'],
  ])('retries a tool rejection with HTTP %s and remembers it for the same configuration', async (status, message) => {
    const config = { ...savedConfig, id: `without_tools_${status}` }
    await chrome.storage.sync.set({ llmConfigs: [config, savedConfig] })
    const fetch = vi.fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: { message } }), {
        status,
        headers: { 'Content-Type': 'application/json' },
      }))
      .mockResolvedValueOnce(completionResponse({ content: '<think>Reasoning</think>["Bonjour"]' }, 'stop'))
      .mockResolvedValueOnce(completionResponse({ content: '["Au revoir"]' }, 'stop'))
      .mockResolvedValueOnce(completionResponse(toolCall(['Bonjour'])))
    vi.stubGlobal('fetch', fetch)

    await expect(requestLLMTranslation(config, ['Hello'], 'English', 'French'))
      .resolves.toEqual({ translations: ['Bonjour'], mode: 'text', toolCallingUnsupported: true })
    const { llmConfigs } = await chrome.storage.sync.get('llmConfigs')
    expect(llmConfigs).toEqual([{ ...config, toolCallingUnsupported: true }, savedConfig])

    // The background reads this saved configuration again after a restart.
    await expect(requestLLMTranslation(llmConfigs[0], ['Goodbye'], 'English', 'French'))
      .resolves.toEqual({ translations: ['Au revoir'], mode: 'text' })
    await expect(requestLLMTranslation({ ...config, model: 'another-model' }, ['Hello'], 'English', 'French'))
      .resolves.toEqual({ translations: ['Bonjour'], mode: 'tool' })
    const bodies = fetch.mock.calls.map(([, request]) => JSON.parse(request?.body as string))
    expect(bodies.map(body => Boolean(body.tools))).toEqual([true, false, false, true])
    expect(bodies[1].messages[0].content).toContain(config.customPrompt)
    expect(JSON.parse(bodies[1].messages[1].content)).toEqual(['Hello'])
  })

  it('leaves an edited connection unchanged when an earlier request finishes', async () => {
    const config = { ...savedConfig, id: 'editing_connection' }
    const edited = { ...config, apiKey: 'new-test-key' }
    await chrome.storage.sync.set({ llmConfigs: [config] })
    const fetch = vi.fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: { message: 'This model does not support tools' } }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      }))
      .mockImplementationOnce(async () => {
        await chrome.storage.sync.set({ llmConfigs: [edited] })
        return completionResponse({ content: '["Bonjour"]' }, 'stop')
      })
    vi.stubGlobal('fetch', fetch)

    await expect(requestLLMTranslation(config, ['Hello'], 'English', 'French'))
      .resolves.toEqual({ translations: ['Bonjour'], mode: 'text', toolCallingUnsupported: true })
    expect((await chrome.storage.sync.get('llmConfigs')).llmConfigs).toEqual([edited])
  })

  it('uses the same text prompt and array format for one or more segments', async () => {
    const config = { ...savedConfig, toolCallingUnsupported: true as const }
    const fetch = vi.fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(completionResponse({ content: '["Bonjour"]' }, 'stop'))
      .mockResolvedValueOnce(completionResponse({ content: '["Bonjour","Au revoir"]' }, 'stop'))
    vi.stubGlobal('fetch', fetch)

    await expect(requestLLMTranslation(config, ['Hello'], 'English', 'French'))
      .resolves.toEqual({ translations: ['Bonjour'], mode: 'text' })
    await expect(requestLLMTranslation(config, ['Hello', 'Goodbye'], 'English', 'French'))
      .resolves.toEqual({ translations: ['Bonjour', 'Au revoir'], mode: 'text' })

    const [single, batch] = fetch.mock.calls.map(([, request]) => JSON.parse(request?.body as string))
    expect(single.messages[0].content).toBe(batch.messages[0].content)
    expect(JSON.parse(single.messages[1].content)).toEqual(['Hello'])
    expect(JSON.parse(batch.messages[1].content)).toEqual(['Hello', 'Goodbye'])
  })

  it.each([
    [401, 'Tools are not supported'],
    [429, 'Tools are not supported'],
    [500, 'The provider is temporarily unavailable'],
  ])('does not retry unrelated HTTP %s errors without tools', async (status, message) => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(
      new Response(JSON.stringify({ error: { message } }), {
        status,
        headers: { 'Content-Type': 'application/json' },
      })
    )
    vi.stubGlobal('fetch', fetch)

    await expect(requestLLMTranslation(savedConfig, ['Hello'], 'English', 'French')).rejects.toThrow('did not complete')
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['["Bonjour","Au revoir"]', ['Bonjour', 'Au revoir']],
    ['["Bonjour"]', null],
  ] as const)('validates batch text fallback %s when the model skips the tool call', async (text, expected) => {
    const fetch = vi.fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(completionResponse({ content: 'I can translate this.' }, 'stop'))
      .mockResolvedValueOnce(completionResponse({ content: text }, 'stop'))
    vi.stubGlobal('fetch', fetch)
    const segments = ['Hello', 'Goodbye']
    const result = requestLLMTranslation(savedConfig, segments, 'English', 'French')
    if (expected) {
      await expect(result).resolves.toEqual({ translations: expected, mode: 'text' })
    } else {
      await expect(result).rejects.toThrow('invalid text translation')
    }
    expect(fetch).toHaveBeenCalledTimes(2)
    const body = JSON.parse(fetch.mock.calls[1][1]?.body as string)
    expect(body.tools).toBeUndefined()
    expect(JSON.parse(body.messages[1].content)).toEqual(segments)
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
