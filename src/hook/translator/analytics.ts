import { Context } from '@/api/context'
import { usePort } from '@/xxuse/usePort'

export function sendAnalytic(eventData: any) {
    eventData.params.locale = chrome.i18n.getMessage('@@ui_locale')
    usePort({
        name: 'analytic',
        message: new Context(eventData),
    })
}