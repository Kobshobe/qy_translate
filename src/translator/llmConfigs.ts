import type { ILLMConfig } from '@/interface/trans'

export async function readLLMConfigs(): Promise<ILLMConfig[]> {
  const { llmConfigs } = await chrome.storage.sync.get('llmConfigs')
  return Array.isArray(llmConfigs) ? llmConfigs : []
}

export function updateLLMConfigs(update: (configs: ILLMConfig[]) => ILLMConfig[]): Promise<ILLMConfig[]> {
  const save = async () => {
    const current = await readLLMConfigs()
    const configs = update(current)
    if (configs !== current) await chrome.storage.sync.set({ llmConfigs: configs })
    return configs
  }

  // Options and the background worker both update the same storage item.
  return navigator.locks ? navigator.locks.request('llmConfigs', save) : save()
}
