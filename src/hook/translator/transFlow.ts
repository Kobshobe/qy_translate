import type { ITranslatorHook, ITransEngine, ITransMsg } from '@/interface/trans'
import { Find } from '@/interface/trans'
import { Context } from '@/api/context'
import { usePort } from '@/xxuse/usePort'

export function createTransFlow(hook: ITranslatorHook) {
    return {
        handleWebErr(context: Context) {
            if (context?.req?.id && context.req.id !== hook.base.transID) return

            if (context.tipsMessages) {
                hook.base.tips.messages = ['', ...context.tipsMessages]
            } else {
                hook.base.tips.messages = []
            }

            if (context.err) {
                hook.options.engine = hook.base.C.transEngine!
            }

            if (context.dialogMsg) {
                switch (context.dialogMsg.message) {
                    case '__transReqErr__':
                        if (hook.options.engine) {
                            hook.base.toast.showToast({
                                message: '__reqErr__',
                                type: 'i18n'
                            })
                            return
                        }
                        context.dialogMsg.confirmText = '__change__'
                        context.dialogMsg.confirmAction = () => {
                            let transEngine: ITransEngine = 'ggTrans__common'
                            if (hook.base.C.transEngine === 'ggTrans__common' || !hook.base.C.transEngine) {
                                transEngine = 'bing__common'
                            } else {
                                transEngine = 'ggTrans__common'
                            }
                            chrome.storage.sync.set({ transEngine }, () => {
                                hook.base.dialog.show = false
                                hook.base.C.transEngine = transEngine
                                hook.base.toast.showToast({
                                    message: '__changeSuccess__',
                                    type: 'i18n'
                                })
                            })
                        }
                        break
                }
                hook.base.dialog.showDialog(context.dialogMsg)
            }
            else if (context.toastMsg) {
                hook.base.toast.showToast(context.toastMsg)
            } else if (context.err && context.errDetail) {
                hook.base.toast.showToast({
                    message: context.errDetail,
                    type: 'normal'
                })
            }
        },
        async trans(info: ITransMsg) {
            hook.options.engine || (hook.options.engine = hook.base.C.transEngine!)
            const t = info.text
            if (!t || t.replace(/\s+|[\r\n]+/g, '').length === 0) {
                return
            }

            // when change engine
            if (hook.base.status === 'result' && info.findStatus !== 'popLoading') {
                info.from || (info.from = hook.options.from)
                info.to || (info.to = hook.options.to)
            }

            if (hook.base.C.mode === 'profession' && info.type === 'select') {
                info.from = hook.base.C.fromLang
                info.to = hook.base.C.toLang
            }

            const find = new Find(info.text)
            hook.show = true
            if (info.findStatus) {
                hook.base.findStatus = info.findStatus
            }

            await usePort({
                name: 'translate',
                message: new Context({
                    text: find.text, from: info.from, to: info.to, type: info.type,
                    mode: hook.base.mode, engine: hook.options.engine, id: ++hook.base.transID
                }),
                callback: (context: Context) => {
                    hook.handleWebErr(context)

                    if (context.req.id !== hook.base.transID) {
                        context.err = 'no equal id'
                    }
                    if (context.err) {
                        if (hook.base.findStatus === 'reLoading') {
                            hook.base.findStatus = 'willOK'
                            setTimeout(() => {
                                if (hook.base.findStatus === 'willOK') hook.base.findStatus = 'ok'
                            }, 400)
                        } else {
                            hook.base.findStatus = 'none'
                        }
                        return
                    }
                    if (!context.res) {
                        hook.base.findStatus = 'ok'
                        return
                    }
                    hook.base.status = 'result'
                    hook.find = find
                    hook.find.result = context.res
                    hook.marksList = []
                    hook.options.isShow = false
                    hook.options.getData()
                    if (hook.base.findStatus === 'reLoading') {
                        hook.base.findStatus = 'willOK'
                        setTimeout(() => {
                            if (hook.base.findStatus === 'willOK') hook.base.findStatus = 'ok'
                        }, 400)
                    } else {
                        hook.base.findStatus = 'ok'
                    }

                    hook.subTranslator.init()
                }
            })
        },
        translateFromEdit() {
            hook.trans(hook.base.bridge.editTrans)
        },
    }
}