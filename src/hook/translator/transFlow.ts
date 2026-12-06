import type { ITranslatorHook, ITransMsg } from '@/interface/trans'
import { Find } from '@/interface/trans'
import { Context } from '@/api/context'
import { usePort } from '@/xxuse/usePort'
import { toRaw } from 'vue'

// An engine-level failure carries this dialogMsg; the first hit re-issues the
// request once, the second opens the fail panel to pick another engine.
const isEngineFail = (context: Context) =>
    context.dialogMsg?.message === '__transReqErr__'

export function createTransFlow(hook: ITranslatorHook) {
    // re-translate after the user picked another engine (or hit retry) from
    // the fail panel; the edit flow must go through the editLoading
    // watchEffect so exactly one request is issued
    function reTransFailed(info: ITransMsg) {
        const retry = { ...info, retried: true }
        hook.fail.hide()
        if (retry.findStatus === 'editLoading') {
            hook.base.bridge.editTrans = retry
            hook.base.findStatus = 'editLoading'
        } else {
            hook.trans(retry)
        }
    }

    return {
        fail: {
            show: false,
            info: null as ITransMsg | null,
            engine: '' as ITranslatorHook['fail']['engine'],
            persist: false,
            mode: 'retry' as 'retry' | 'picker',
            hide() {
                hook.fail.show = false
                hook.fail.info = null
                hook.fail.engine = ''
                hook.fail.mode = 'retry'
            },
            choose() {
                if (!hook.fail.engine) return
                const engine = hook.fail.engine
                const info = hook.fail.info ? { ...hook.fail.info } : null
                const isPicker = hook.fail.mode === 'picker'
                const persist = hook.fail.persist
                hook.fail.hide()
                if (engine === '__add_more__') {
                    hook.base.openOptionsPage('resultOption')
                    return
                }
                if (isPicker || persist) {
                    hook.base.C.transEngine = engine
                }
                if (persist) {
                    chrome.storage.sync.set({ transEngine: engine })
                }
                hook.options.engine = engine
                if (!isPicker && info) {
                    reTransFailed(info)
                }
            }
        },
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
                        // sub-translations and non-trans requests keep the toast;
                        // main translations open the engine-picker panel
                        if (!context.req?.type || context.req.type === 'sub') {
                            hook.base.toast.showToast({
                                message: '__reqErr__',
                                type: 'i18n'
                            })
                            return
                        }
                        hook.fail.info = {
                            text: context.req.text,
                            from: context.req.from,
                            to: context.req.to,
                            type: context.req.type,
                            findStatus: context.req.findStatus || 'reLoading',
                            retried: true
                        }
                        hook.fail.mode = 'retry'
                        hook.fail.show = true
                        return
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
            // read-only here: writing options.engine would invalidate the
            // editLoading watchEffect that called us and duplicate the request
            const engine = hook.options.engine || hook.base.C.transEngine!
            const t = info.text
            if (!t || t.replace(/\s+|[\r\n]+/g, '').length === 0) {
                return
            }
            if (!info.retried) {
                hook.fail.hide()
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

            const payload = {
                text: find.text, from: info.from, to: info.to, type: info.type,
                mode: hook.base.mode, engine,
                findStatus: info.findStatus, retried: !!info.retried
            }

            const callback = (context: Context) => {
                const isCurrent = !context?.req?.id || context.req.id === hook.base.transID
                // first engine failure: re-issue the identical request once,
                // leaving the loading state untouched
                if (isCurrent && isEngineFail(context) && !context.req?.retried) {
                    const retry = { ...payload, retried: true, id: ++hook.base.transID }
                    usePort({ name: 'translate', message: new Context(retry), callback })
                    return
                }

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

            await usePort({
                name: 'translate',
                // increment on the raw object: tracking transID inside the
                // editLoading watchEffect would re-trigger it per request
                message: new Context({ ...payload, id: ++toRaw(hook.base).transID }),
                callback
            })
        },
        translateFromEdit() {
            hook.trans(hook.base.bridge.editTrans)
        },
    }
}
