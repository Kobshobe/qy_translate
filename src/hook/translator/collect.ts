import type { ITranslatorHook } from '@/interface/trans'
import { Context } from '@/api/context'
import { usePort } from '@/xxuse/usePort'
import { getMarkHtml } from '@/utils/mark'

export function createCollect(hook: ITranslatorHook) {
    return {
        getMarkHtml() {
            return getMarkHtml(hook.marksList, hook.find.text)
        },
        async updateMark({ success, fail, info }: { success: Function, fail: Function, info: { marks: string, tid: number } }) {
            await usePort({
                name: 'updateMark',
                message: new Context(info),
                callback: (context: Context) => {
                    hook.handleWebErr(context)
                    if (!context.err) {
                        success()
                    } else {
                        fail()
                    }
                }
            })
        },
        async reduceCollect() {
            await usePort({
                name: 'reduceCollect',
                message: new Context({ tid: hook.find.tid }),
                callback: (context: Context) => {
                    hook.handleWebErr(context)
                    if (!context.err) {
                        hook.find.isCollected = false
                        hook.find.tid = null
                    }
                },
            })
        },
        async collect({ success, fail }: { success?: Function, fail?: Function }) {
            if (!hook.find.result) return
            if (hook.find.text.length > 1000 || hook.find.result.text.length > 1000) {
                hook.base.toast.showToast({ type: 'i18n', message: 'collTooLong' })
                fail?.call(hook)
                return
            }
            await usePort({
                name: 'collect',
                message: new Context({
                    text: hook.find.text,
                    translation: hook.find.result.text,
                    marks: hook.subTranslator.marksStr,
                    resultFrom: hook.find.result.resultFrom,
                    resultTo: hook.find.result.resultTo,
                    engine: hook.find.result.engine
                }),
                callback: (c: Context) => {
                    hook.handleWebErr(c)
                    if (!c.err) {
                        hook.find.isCollected = true
                        hook.find.tid = c.res.tid
                        success && success(c.resp)
                    } else {
                        fail && fail()
                    }
                }
            })
        },
    }
}