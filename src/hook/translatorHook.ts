import { reactive, watch, markRaw, watchEffect } from 'vue'
import type { IBaseHook, ITranslatorHook, ITransMode, ITransStatus } from '@/interface/trans'
import { Find } from '@/interface/trans'
import { sendAnalytic } from './translator/analytics'
import { createDialog, createToast, createTips } from './translator/uiState'
import { createConfigActions } from './translator/configActions'
import { createSubTranslator } from './translator/subTranslator'
import { createResultOptions } from './translator/resultOptions'
import { createCollect } from './translator/collect'
import { createTransFlow } from './translator/transFlow'
import { createResultActions } from './translator/resultActions'

export { editHook } from './translator/editHook'
import { editHook } from './translator/editHook'

/**
 * Shared translator state. The object shape is the contract consumed by all
 * translator components via inject('baseHook'); implementations live in
 * ./translator/* modules and are composed here.
 */
export function baseTransHook(mode: ITransMode, status: ITransStatus): IBaseHook {
    const hook = reactive({
        mode,
        isResultInit: false,
        status,
        findStatus: 'none',
        transID: 0,
        isHold: false,
        bridge: markRaw({}),
        lockLang: false,
        C: {},
        init(mode: ITransMode, status: ITransStatus) {
            hook.mode = mode
            hook.status = status
            hook.getConf()
        },
        eventToAnalytic: sendAnalytic,
        setNoneStatus(changeID = false) {
            if (!hook.isHold) {
                hook.status = 'none'
                hook.dialog.show = false
                hook.toast.show = false
            }
            hook.findStatus = 'none'
            if (changeID) hook.transID++
        },
        setHold() {
            hook.isHold = !hook.isHold
            hook.eventToAnalytic({
                name: 'setHold',
                params: {
                    value: hook.isHold
                }
            })
        },
    }) as unknown as IBaseHook

    Object.assign(hook, createConfigActions(hook))
    hook.dialog = createDialog(hook)
    hook.toast = createToast(hook)
    hook.tips = createTips(hook)

    watch(() => hook.status, () => {
        if (hook.status === 'editing') {
            hook.getConf()
        }
    })

    hook.getConf()
    hook.E = editHook(hook)

    return hook
}

export function transHook(baseHook: IBaseHook): ITranslatorHook {
    const hook = reactive({
        base: baseHook,
        lastFindText: '',
        show: false,
        find: new Find(''),
        fromIframe: undefined,
        toIframe: undefined,
        subIfram: undefined,
        marksList: [],
        canReduceMark: false,
        eventToAnalytic: sendAnalytic,
        setResultPostion() { },
    }) as unknown as ITranslatorHook

    hook.subTranslator = createSubTranslator(hook)
    hook.options = createResultOptions(hook)
    Object.assign(hook, createCollect(hook), createTransFlow(hook), createResultActions(hook))

    hook.options.getData()

    watchEffect(() => {
        if (hook.base.findStatus === 'editLoading') {
            hook.translateFromEdit()
        }
    })

    return hook
}