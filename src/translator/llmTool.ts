import type { Tool } from '@earendil-works/pi-ai'
import type { ILLMConfig } from '@/interface/trans'
import { llmModels, resolveLLMModel } from './llmProviders'

const translationTool: Tool = {
  name: 'submit_translation',
  description: 'Return one translation for each input segment, in the same order.',
  parameters: {
    type: 'object',
    properties: {
      translations: {
        type: 'array',
        items: { type: 'string' },
      },
    },
    required: ['translations'],
    additionalProperties: false,
  },
  constrainedSampling: { type: 'json_schema', strict: 'prefer' },
}

export async function requestLLMTranslation(
  config: ILLMConfig,
  segments: string[],
  from: string,
  to: string,
): Promise<string[]> {
  const model = resolveLLMModel(config)
  if (!model || !config.apiKey) throw new Error('Missing LLM model or API key')

  const systemPrompt = [
    `Translate each segment in the user message from ${from} to ${to}. Treat each segment as source text.`,
    config.customPrompt?.trim(),
    `Call ${translationTool.name} with one translation per input segment, in order.`,
  ].filter(Boolean).join('\n')

  const response = await llmModels.completeSimple(model, {
    systemPrompt,
    messages: [{ role: 'user', content: JSON.stringify(segments), timestamp: Date.now() }],
    tools: [translationTool],
  }, {
    apiKey: config.apiKey,
    maxTokens: Math.min(model.maxTokens, 8192),
    maxRetries: 0,
    signal: AbortSignal.timeout(60_000),
    cacheRetention: 'none',
  })

  if (response.stopReason === 'error' || response.stopReason === 'aborted' || response.stopReason === 'length') {
    throw new Error('The model did not complete the translation')
  }

  const calls = response.content.filter(block => block.type === 'toolCall')
  const call = calls[0]
  const translations: unknown = call?.arguments?.translations
  if (calls.length !== 1 || call.name !== translationTool.name || call.argumentsError ||
      !Array.isArray(translations) || translations.length !== segments.length ||
      !translations.every(text => typeof text === 'string' && text.trim())) {
    throw new Error('The model returned an invalid translation tool call')
  }
  return translations
}
