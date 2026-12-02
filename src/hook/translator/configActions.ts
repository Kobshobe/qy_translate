import type { IBaseHook } from '@/interface/trans'
import { getTransConf } from '@/utils/chromeApi'
import { Context } from '@/api/context'
import { usePort } from '@/xxuse/usePort'

export function createConfigActions(hook: IBaseHook) {
    return {
        async getConf() {
            hook.C = await getTransConf()
        },
        changeTreadWord() {
            if (!hook.C.isTreadWord) {
                hook.toast.showToast({ type: 'i18n', message: 'treadWordOff' })
            }
            chrome.storage.sync.set({ isTreadWord: hook.C.isTreadWord })
            hook.eventToAnalytic({
                name: 'changeTreadWord',
                params: {
                    value: hook.C.isTreadWord,
                    scene: hook.mode
                }
            })
        },
        exchangeLang() {
            if (hook.C.toLang === '__auto__' || hook.C.fromLang === 'auto') {
                hook.toast.showToast({
                    message: '__cannotDoIt__',
                    type: 'i18n'
                })
                return
            }
            [hook.C.fromLang, hook.C.toLang] = [hook.C.toLang, hook.C.fromLang]
            hook.changeLang(true)
        },
        changeLang(isExchange: boolean = false) {
            if (hook.status === 'result') return
            chrome.storage.sync.set({
                fromLang: hook.C.fromLang,
                toLang: hook.C.toLang
            })
            hook.eventToAnalytic({
                name: 'changeLang',
                params: {
                    fromLang: hook.C.fromLang,
                    toLang: hook.C.toLang,
                    isExchange,
                    scene: hook.mode,
                }
            })
        },
        openOptionsPage(type: string) {
            usePort({
                name: 'openOptionsPage',
                message: new Context({ tab: '', type })
            })
        },
    }
}