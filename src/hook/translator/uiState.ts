import { computed } from 'vue'
import type { IBaseHook } from '@/interface/trans'

export function createDialog(hook: IBaseHook): IBaseHook['dialog'] {
    return {
        show: false,
        message: '',
        confirmText: '',
        cancelText: '',
        confirmAction: undefined,
        showDialog: ({ message, confirmText, cancelText, confirmAction, type }) => {
            hook.dialog.cancelText = ''
            hook.dialog.confirmText = ''
            hook.dialog.confirmAction = undefined
            if (type === 'i18n') {
                hook.dialog.message = chrome.i18n.getMessage(message)
                cancelText && (hook.dialog.cancelText = chrome.i18n.getMessage(cancelText));
                confirmText && (hook.dialog.confirmText = chrome.i18n.getMessage(confirmText));
            } else {
                hook.dialog.message = message
                hook.dialog.cancelText = cancelText
                hook.dialog.confirmText = confirmText
            }
            if (!hook.dialog.confirmText && !hook.dialog.cancelText) {
                hook.dialog.cancelText = chrome.i18n.getMessage('__gotIt__')
            }
            hook.dialog.confirmAction = confirmAction
            if (hook.dialog.message) hook.dialog.show = true
        }
    }
}

export function createToast(hook: IBaseHook): IBaseHook['toast'] {
    return {
        show: false,
        msg: '',
        closeTimer: undefined,
        showToast({ type, message, duration = 1000 }) {
            clearTimeout(hook.toast.closeTimer)
            hook.toast.show = false
            if (type === 'i18n') {
                hook.toast.msg = chrome.i18n.getMessage(message)
                if (!hook.toast.msg) return
            } else {
                hook.toast.msg = message
            }
            hook.toast.show = true
            hook.toast.closeTimer = setTimeout(() => {
                hook.toast.show = false
            }, duration)
        }
    }
}

export function createTips(hook: IBaseHook): IBaseHook['tips'] {
    return {
        messages: [],
        message: computed(() => {
            if (hook.tips.messages.length < 1) {
                return ''
            }
            return hook.tips.messages.reduce((total: string, message: string) => {
                return total += chrome.i18n.getMessage(message)
            })
        })
    }
}