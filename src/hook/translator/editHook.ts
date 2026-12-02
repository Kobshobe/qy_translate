import { reactive } from 'vue'
import type { IBaseHook, IEditHook, ITransMsg } from '@/interface/trans'

export function editHook(baseHook: IBaseHook): IEditHook {
    const hook: IEditHook = reactive({
        base: baseHook,
        editingText: '',
        lastFindText: '',
        clear() {
            hook.editingText = ''
            hook.base.findStatus = 'none'
            hook.base.transID++
        },
        getLastFindText() {
            hook.editingText = hook.lastFindText
        },
        pasteAndTrans() {
            const t = document.createElement('input')
            document.body.appendChild(t)
            t.focus()
            document.execCommand('paste')
            const clipboardText = t.value
            hook.editingText = clipboardText
            document.body.removeChild(t)
            hook.trans('popup_paste')
        },
        trans(type = 'popup_icon') {
            if (hook.editingText.replace(/\s+|[\r\n]+/g, '').length === 0) {
                return
            }
            let from, to
            if (hook.base.C.mode !== 'simple') {
                from = hook.base.C.fromLang
                to = hook.base.C.toLang
                if (from !== 'auto' && to === '__auto__') {
                    if (from !== hook.base.C.mainLang) {
                        to = hook.base.C.mainLang
                    } else {
                        to = hook.base.C.secondLang
                    }
                }
            }
            hook.base.bridge.editTrans = <ITransMsg>{ text: hook.editingText, type, from, to, findStatus: 'editLoading' }
            hook.base.isResultInit = true
            hook.base.findStatus = 'editLoading'
        },
        enterTrans(e: any) {
            if (e.code === 'Enter' && !e.shiftKey) {
                if (hook.base.C.keyDownTrans === 'Enter') {
                    hook.trans('popup_enter')
                }
            } else if (e.code === 'Enter' && e.shiftKey) {
                if (hook.base.C.keyDownTrans === 'Shift+Enter') {
                    hook.trans('popup_shift_enter')
                }
            }
        }
    })

    return hook
}