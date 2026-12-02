import type { ITranslatorHook } from '@/interface/trans'
import { Context } from '@/api/context'
import { usePort } from '@/xxuse/usePort'
import { newMarkManager } from '@/utils/mark'

export function createSubTranslator(hook: ITranslatorHook): ITranslatorHook['subTranslator'] {
    return {
        status: 'hide',
        selectText: '',
        selectRange: [],
        top: 0,
        left: 0,
        isLoading: false,
        resultData: undefined,
        marksStr: '[]',
        async translate() {
            hook.subTranslator.status = 'loading'
            hook.subTranslator.isLoading = true
            if (!hook.find.result) return
            await usePort({
                name: 'translate',
                message: new Context({ text: hook.subTranslator.selectText, from: hook.find.result.resultFrom, to: hook.find.result.resultTo, type: 'sub', engine: hook.find.result.engine }),
                callback: (context: Context) => {
                    hook.handleWebErr(context)
                    hook.subTranslator.resultData = context.res
                    hook.subTranslator.status = 'result'
                }
            })
        },
        afterMark(canReduce: boolean) {
            hook.canReduceMark = canReduce
            if (hook.subTranslator.status !== 'result') hook.subTranslator.status = 'hide'
        },
        bookMark() {
            hook.canReduceMark = newMarkManager([hook.subTranslator.selectRange[0], hook.subTranslator.selectRange[1]], hook.marksList).canReduce
        },
        async mark() {
            const markInfo = newMarkManager([hook.subTranslator.selectRange[0], hook.subTranslator.selectRange[1]], hook.marksList)
            hook.subTranslator.marksStr = JSON.stringify(markInfo.newMarksList)
            if (!hook.find.isCollected) {
                if (markInfo.canReduce) {
                    // 收藏标记后取消收藏，此时取消标记直接取消不触发收藏
                    hook.marksList = markInfo.newMarksList
                    hook.subTranslator.afterMark(markInfo.canReduce)
                } else {
                    if (hook.subTranslator.status !== 'result') hook.subTranslator.status = 'loading'
                    await hook.collect({
                        success: () => {
                            hook.subTranslator.afterMark(!markInfo.canReduce)
                            hook.marksList = markInfo.newMarksList
                        }, fail: () => {
                            hook.subTranslator.afterMark(markInfo.canReduce)
                        }
                    })
                }
            } else {
                if (!hook.find.tid) return
                await hook.updateMark({
                    success: () => {
                        hook.marksList = markInfo.newMarksList
                        hook.subTranslator.afterMark(!markInfo.canReduce)
                    },
                    fail: () => {
                        hook.subTranslator.afterMark(markInfo.canReduce)
                    },
                    info: {
                        tid: hook.find.tid,
                        marks: hook.subTranslator.marksStr
                    }
                })
            }
        },
        init() {
            hook.subTranslator.status = 'hide'
            hook.subTranslator.isLoading = false
            hook.subTranslator.selectText = ''
        }
    }
}