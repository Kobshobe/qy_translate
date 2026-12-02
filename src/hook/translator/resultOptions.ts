import type { ITranslatorHook, ITransEngine } from '@/interface/trans'

export function createResultOptions(hook: ITranslatorHook) {
    return {
        isShow: false,
        from: '' as string | undefined,
        to: '' as string | undefined,
        engine: '' as ITranslatorHook['options']['engine'],
        getData() {
            if (hook.base.status === 'result') {
                hook.options.engine = hook.find.result!.engine as ITransEngine
                hook.base.C.transEngine = hook.options.engine
                hook.options.from = hook.find.result?.resultFrom
                hook.options.to = hook.find.result?.resultTo
            } else {
                hook.options.from = hook.base.C.fromLang
                hook.options.to = hook.base.C.toLang
            }
        },
        async setLang() {
            await hook.options.close()
        },
        async close() {
            hook.options.isShow = false
            if (
                hook.options.from !== hook.find.result?.resultFrom ||
                hook.options.to !== hook.find.result?.resultTo) {
                await hook.trans({ text: hook.find.text, type: 'changeLang', from: hook.options.from, to: hook.options.to, findStatus: 'reLoading' })
            }
        },
        openOptionsPage() {
            hook.base.openOptionsPage('resultOption')
            hook.options.isShow = false
        },
        show() {
            if (!hook.find.result) return
            hook.options.getData()
            hook.options.isShow = true
            hook.eventToAnalytic({ name: 'result_option_show', params: {} })
        },
        async exchange() {
            await hook.trans({ text: hook.find.result!.text, type: 'exchange', from: hook.options.to, to: hook.options.from, findStatus: 'reLoading' })
            hook.options.isShow = false
        },
        async changeEngine() {
            if (hook.options.engine === '__add_more__') {
                hook.options.isShow = false
                hook.base.openOptionsPage('resultOption')
                return
            }
            hook.options.isShow = false
            await hook.trans({ text: hook.find.text, type: 'changeEngine', findStatus: 'reLoading' })
        }
    }
}