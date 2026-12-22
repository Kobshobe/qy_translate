import type { Api, Model, ThinkingLevel } from '@earendil-works/pi-ai'
import { createProvider, getSupportedThinkingLevels } from '@earendil-works/pi-ai/models'
import { anthropicMessagesApi } from '@earendil-works/pi-ai/api/anthropic-messages.lazy'
import { openAICompletionsApi } from '@earendil-works/pi-ai/api/openai-completions.lazy'
import { builtinModels } from '@earendil-works/pi-ai/providers/all'
import type { ILLMConfig } from '@/interface/trans'

export const llmModels = builtinModels()

export function getCatalogModels(provider: string) {
  // The extension takes an API key. Models that need a deployment or account
  // URL cannot be configured using only their catalog entry.
  return llmModels.getModels(provider).filter(model =>
    // pi-ai loads Bedrock's Node-only adapter outside browser bundles.
    model.api !== 'bedrock-converse-stream' && model.input.includes('text') &&
    (model.api === 'google-vertex' || /^https?:\/\/[^{}]+$/.test(model.baseUrl))
  )
}

export const llmProviders = llmModels.getProviders()
  .filter(provider => provider.auth.apiKey && getCatalogModels(provider.id).length)
  .sort((a, b) => a.name.localeCompare(b.name))

export const CUSTOM_LLM_PROVIDER = 'custom'

llmModels.setProvider(createProvider({
  id: CUSTOM_LLM_PROVIDER,
  auth: {
    apiKey: {
      name: 'API key',
      resolve: async ({ credential }) => credential?.key
        ? { auth: { apiKey: credential.key }, source: 'configured API key' }
        : undefined,
    },
  },
  models: [],
  api: {
    'openai-completions': openAICompletionsApi(),
    'anthropic-messages': anthropicMessagesApi(),
  },
}))

export function getLLMReasoningLevels(model?: Model<Api>): ThinkingLevel[] {
  return model ? getSupportedThinkingLevels(model).filter(level => level !== 'off') : []
}

export function resolveLLMModel(config: ILLMConfig): Model<Api> | undefined {
  if (!config.apiUrl) {
    return config.provider ? llmModels.getModel(config.provider, config.model) : undefined
  }

  // Existing configurations keep their endpoint, model ID, and API protocol.
  const url = config.apiUrl.replace(/\/+$/, '')
  const isAnthropic = url.includes('anthropic')
  const api = isAnthropic ? 'anthropic-messages' : 'openai-completions'
  const baseUrl = isAnthropic ? url.replace(/\/v1(?:\/messages)?$/, '') : url
  const catalogModel = llmModels.getModels().find(model =>
    model.id === config.model && model.api === api &&
    model.baseUrl.replace(/\/+$/, '') === baseUrl
  )
  const deepSeekAnthropic = baseUrl === 'https://api.deepseek.com/anthropic'
    ? llmModels.getModel('deepseek', config.model)
    : undefined
  const reasoningCompat = config.reasoning
    ? deepSeekAnthropic ? { forceAdaptiveThinking: true } : catalogModel?.compat
    : undefined

  return {
    id: config.model,
    name: config.model,
    provider: CUSTOM_LLM_PROVIDER,
    api,
    baseUrl,
    input: ['text'],
    reasoning: catalogModel?.reasoning ?? deepSeekAnthropic?.reasoning ?? false,
    thinkingLevelMap: (catalogModel ?? deepSeekAnthropic)?.thinkingLevelMap,
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    contextWindow: 131072,
    maxTokens: 8192,
    compat: isAnthropic ? reasoningCompat : {
      ...reasoningCompat,
      supportsStore: false,
      maxTokensField: 'max_tokens',
      supportsUsageInStreaming: false,
    },
  }
}
