import type { ITranslatorHook } from '@/interface/trans'
import { BaiduTrans } from '@/translator/baiduTrans'

export function createResultActions(hook: ITranslatorHook) {
    return {
        getTTS(audioType: string, id: string) {
            let text = ''
            let lang = ''
            if (!hook.find.result) return
            if (audioType === 'from') {
                text = hook.find.text
                lang = hook.find.result.resultFrom
            } else if (audioType === 'to') {
                text = hook.find.result.text
                lang = hook.find.result.resultTo
            } else if (audioType === 'sub') {
                text = hook.subTranslator.selectText
                lang = hook.find.result.resultFrom
            }

            const iframe = (hook as any)[`${audioType}Iframe`]
            const engine = new BaiduTrans()

            iframe.contentWindow.postMessage({
                source: 'phrase',
                action: 'playAudio',
                src: engine.getTTSSrc(lang, text),
                id: id
            }, '*')
        },
        toEdit() {
            hook.base.E.lastFindText = hook.base.E.editingText
            hook.base.E.editingText = ''
            hook.base.status = 'editing'
            hook.eventToAnalytic({
                name: 'to_edit',
                params: {}
            })
        },
        copyResult() {
            const tempInput = document.createElement('input')
            if (!hook.find.result) return
            tempInput.value = hook.find.result.text
            document.body.appendChild(tempInput)
            tempInput.select()
            document.execCommand('copy')
            document.body.removeChild(tempInput)
            hook.base.toast.showToast({ type: 'i18n', message: 'copyOK' })
            hook.eventToAnalytic({
                name: 'copy_trans_result',
                params: {
                    len: hook.find.result.text
                }
            })
        },
    }
}