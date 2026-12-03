import { engines } from '@/translator/trans_base'
import { geti18nMsg } from '@/utils/share'
import type { ILLMConfig } from '@/interface/trans'

export interface EngineItem {
    code: string
    label: string
}

export interface EngineGroup {
    code: string
    label: string
    engines: EngineItem[]
}

export function buildEngineGroups(llmConfigs: ILLMConfig[]): EngineGroup[] {
    return engines
        .map((group: any) => {
            if (group.code === '__llm__') {
                const llmEngines: EngineItem[] = [
                    ...llmConfigs.map((cfg: ILLMConfig) => ({
                        code: 'llm__' + cfg.id,
                        label: cfg.name
                    })),
                    { code: '__add_more__', label: '+ ' + geti18nMsg('__addMore__') }
                ]
                return {
                    code: group.code,
                    label: geti18nMsg(group.code),
                    engines: llmEngines
                }
            }
            // For __commonTrans__ group
            const groupEngines: EngineItem[] = Object.values(group.engines).map((e: any) => ({
                code: e.code,
                label: geti18nMsg(e.code)
            }))
            return {
                code: group.code,
                label: geti18nMsg(group.code),
                engines: groupEngines
            }
        })
        // Hide empty groups (e.g. __llm__ when no configs exist)
        .filter((group: EngineGroup) => group.engines.length > 0)
}

export async function loadEngineGroups(): Promise<EngineGroup[]> {
    try {
        const result = await chrome.storage.sync.get('llmConfigs')
        return buildEngineGroups(result.llmConfigs || [])
    } catch (e) {
        // storage unavailable — fall back to built-in engines only
        return buildEngineGroups([])
    }
}
