import { type IAllStorage } from '@/interface/trans'
import { v4 } from "uuid";
import { eventToGoogle } from './analytics'
import { languages, resolveTransEngine } from '@/translator/trans_base'
import { getUninstallUrl, clientVersion } from '@/config'

export async function getTransConf(): Promise<IAllStorage> {
    const conf: IAllStorage = await getFromeStorage([
        'isTreadWord', 'fromLang', 'toLang', 'mode', 'transEngine', 'showProun', 'keyDownTrans',
        'mainLang', 'secondLang', 'fbVisible', 'fbDefaultSide',
        'pageTransStyle', 'pageTransDisplayMode', 'pageTransDimOriginal',
    ])
    conf.isTreadWord = dealTreadWord(conf.isTreadWord);
    conf.menuTrans = dealTreadWord(conf.menuTrans);
    conf.pageTransMenu = dealTreadWord(conf.pageTransMenu);
    conf.showProun = dealTreadWord(conf.showProun)
    conf.fbVisible = dealTreadWord(conf.fbVisible)
    conf.fbDefaultSide || (conf.fbDefaultSide = 'right')
    conf.pageTransStyle || (conf.pageTransStyle = 'none')
    conf.pageTransDisplayMode || (conf.pageTransDisplayMode = 'bilingual')
    conf.fromLang || (conf.fromLang = 'auto');
    conf.toLang || (conf.toLang = '__auto__');
    conf.mode || (conf.mode = 'profession');
    conf.transEngine = await resolveTransEngine();
    conf.keyDownTrans || (conf.keyDownTrans = 'Enter');
    if (!conf.mainLang) {
        [conf.mainLang, conf.secondLang] = setLang();
        eventToGoogle({
            name: 'errConfSetLang',
            params: {}
        })
    }

    return conf
}

function dealTreadWord(isTreadWord: any): boolean {
    if (isTreadWord === false) {
        return false
    } else {
        return true
    }
}

export async function getFromeStorage(field: string[]): Promise<IAllStorage> {
    return new Promise<IAllStorage>((resolve) => {
        chrome.storage.sync.get(field, (result) => {
            resolve(result)
        })
    })
}

export async function getClientId(): Promise<string> {
    return new Promise<string>((resolve) => {
        chrome.storage.sync.get(['uuid'], (result: any) => {
            if (result.uuid) {
                resolve("uuid:" + result.uuid)
            } else {
                const uuid = v4()
                chrome.storage.sync.set({ uuid })
                resolve("uuid:" + uuid)
            }
        })
    })
}



export function setMainLang(lang: string, scene: string) {
    chrome.storage.sync.set({ mainLang: lang })
    if (scene != "init") {
        eventToGoogle({
            name: 'setMainLang',
            params: {
                lang,
                scene
            }
        })
    }

}

export function setSecondLang(lang: string) {
    chrome.storage.sync.set({ secondLang: lang })
    eventToGoogle({
        name: 'setSecondLang',
        params: {
            lang
        }
    })
}

export function openOptionsPage(msg: any) {
    chrome.storage.sync.set({
        optionPageOpenParmas: msg
    }, () => {
        if (msg?.hash) {
            chrome.tabs.create({ url: chrome.runtime.getURL('options.html' + msg.hash) })
        } else {
            chrome.runtime.openOptionsPage()
        }
        eventToGoogle({
            name: "open_options_page",
            params: msg
        })
    })
}

export function getOptionOpenParmas(): Promise<IAllStorage> {
    return new Promise<IAllStorage>((resolve, _) => {
        chrome.storage.sync.get(['optionPageOpenParmas'], (result: any) => {
            resolve(result)
            // chrome.storage.sync.remove('optionPageOpenParmas')
        })
    })
}

/** 刷新卸载跳转 URL，附带当前版本号和使用时长 */
function updateUninstallUrl() {
    chrome.storage.sync.get(['installTime'], (res) => {
        const installTime = res.installTime || Date.now()
        // 使用时长（秒）
        const usage = Math.max(0, Math.floor((Date.now() - installTime) / 1000))
        chrome.runtime.setUninstallURL(getUninstallUrl({
            cv: clientVersion,
            usage: String(usage),
        }))
    })
}

export function onInstall(details: any) {
    const isNewInstall = details.reason === 'install'
    if (isNewInstall) {
        chrome.tabs.create({ url: "https://github.com/Kobshobe/qy_translate/blob/main/docs/Instructions/Instructions(English).md" })
        chrome.storage.sync.set({ installTime: new Date().valueOf() })
        // 用户卸载扩展时跳转到重定向页面（发送 GA 事件后转问卷）
        updateUninstallUrl()
    }
    eventToGoogle({
        name: isNewInstall ? 'newInstall' : 'onInstall',
        params: {
            previousVersion: details.previousVersion,
            reason: details?.reason,
            ...(isNewInstall ? { version: clientVersion } : {}),
        }
    })

    checkLang()
}

export function bgInit() {
    chrome.storage.sync.get(['bgInit', 'mode', 'mainLang', 'secondLang', 'showProun', 'isTreadWord', 'transEngine', 'keyDownTrans'], (res: any) => {
        const now = new Date().valueOf()
        if (!res.mode) res.mode = 'noset'
        if (res.bgInit) {
            if (now - res.bgInit < 600000) return
            chrome.storage.sync.set({
                bgInit: new Date().valueOf()
            })
        } else {
            chrome.storage.sync.set({
                bgInit: {
                    lastToAnalytic: new Date().valueOf()
                }
            })
            eventToGoogle({
                name: "bg_init",
                params: {
                    transMode: res.mode,
                    mainLang: res.mainLang,
                    secondLang: res.secondLang,
                    showProun: res.showProun,
                    isTreadWord: res.isTreadWord,
                    transEngine: res.transEngine,
                    keyDownTrans: res.keyDownTrans,
                    wrap: `${res.mode}_${res.mainLang}_${res.secondLang}_${res.showProun}_${res.isTreadWord}_${res.transEngine}_${res.keyDownTrans}`
                }
            })
        }
        // 周期性刷新卸载 URL，保持版本号/使用时长最新
        updateUninstallUrl()
    })
}

export async function openPDFReader(scene: "option" | "actionMenu" | "openLink" | "popup", link: string = '') {
    let url = chrome.runtime.getURL("pdf-viewer.html")
    let openType = "none"
    if (scene === 'actionMenu' || scene === 'popup') {
        link = await getCurrentTabUrl()
    }

    if (link.length > 4) {
        if (scene === 'openLink' || isPdfUrl(link)) {
            url = url + "?url=" + encodeURIComponent(link)
        }
        const s = link.split('://')
        if (s.length > 1) {
            openType = s[0]
        }
    }

    if (scene === 'openLink') {
        window.location.href = url
    } else {
        chrome.tabs.create({ url })
    }

    eventToGoogle({ name: "open_pdf_reader", params: { scene, openType } })
}

function isPdfUrl(link: string): boolean {
    try {
        return new URL(link).pathname.toLowerCase().endsWith('.pdf')
    } catch {
        return false
    }
}

function getCurrentTabUrl(): Promise<string> {
    return new Promise<string>((resolve) => {
        chrome.tabs.query({ active: true, lastFocusedWindow: true }, tabs => {
            const url = tabs[0].url;
            if (url) {
                resolve(url)
            } else {
                resolve("")
            }
        });
    })
}

export function checkLang() {
    chrome.storage.sync.get(['mainLang'], (res) => {
        if (!res.mainLang) {
            const [mainLang, secondLang] = setLang()
            eventToGoogle({
                name: 'firstSetLang',
                params: {
                    mainLang,
                    secondLang,
                }
            })
        }

    })
}

function setLang(): string[] {
    let secondLang: string;
    let mainLang: string
    const lang = navigator.language
    if (lang === 'zh-CN' || lang === 'zh') {
        mainLang = 'zh-CN';
    } else if (lang === 'zh-TW' || lang === 'zh-HK') {
        mainLang = 'zh-TW';
    } else {
        //@ts-ignore
        if (languages[lang]) {
            mainLang = lang
        } else {
            mainLang = 'en'
        }
    }
    if (mainLang !== 'en') {
        secondLang = 'en'
    } else {
        secondLang = 'zh-CN'
    }
    chrome.storage.sync.set({ mainLang, secondLang })
    return [mainLang, secondLang]
}
