import type { ILLMConfig } from '@/interface/trans'

const providerIcons = new Map([
  ['anthropic', 'llm_claude'],
  ['claude', 'llm_claude'],
  ['deepseek', 'llm_deepseek'],
  ['kimi', 'llm_kimi'],
  ['kimi-coding', 'llm_kimi'],
  ['moonshotai', 'llm_kimi'],
  ['moonshotai-cn', 'llm_kimi'],
  ['minimax', 'llm_minimax'],
  ['minimax-cn', 'llm_minimax'],
  ['openai', 'llm_openai'],
  ['glm', 'llm_glm'],
  ['zai', 'llm_glm'],
  ['zai-coding-cn', 'llm_glm'],
  ['qwen', 'llm_qwen'],
])

const legacyUrlIcons = [
  ['api.deepseek.com', 'llm_deepseek'],
  ['moonshot', 'llm_kimi'],
  ['anthropic', 'llm_claude'],
  ['api.openai.com', 'llm_openai'],
  ['minimax', 'llm_minimax'],
  ['bigmodel', 'llm_glm'],
  ['dashscope', 'llm_qwen'],
]

export function getLLMIcon(config: ILLMConfig): string {
  const fromUrl = legacyUrlIcons.find(([keyword]) => config.apiUrl?.includes(keyword))
  return providerIcons.get(config.provider ?? config.id.split('_')[0]) ?? fromUrl?.[1] ?? ''
}
