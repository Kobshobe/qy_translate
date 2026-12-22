import fs from 'node:fs'
import { apiWrap } from '@/utils/apiWithPort'

const rawdata = fs.readFileSync(new URL('../public/_locales/zh_CN/messages.json', import.meta.url), 'utf8')
const locale: Record<string, { message: string }> = JSON.parse(rawdata)

const storage = new Map<string, any>()

const tokenInfo = {
    token: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJleHAiOjE2MjY1MTQxNzcsInVpZCI6InRlc3RvcGVuaWQjI2V4dGVuc2lvblYxIn0.3QNX6w8o9-p62Nj_RuVROPo7yMWVYXY-92dCHYTBaNE',
    saveTime: new Date().getTime(),
    liveTime: 100000000000,
    openid: "testopenid"
}

storage.set("tokenInfo", tokenInfo)

type MessageCallback = (msg: any) => void

const chrome = {
    i18n: {
        getMessage(message: string) {
            if (message === '@@ui_locale') return 'zh_CN'
            return locale[message]?.message ?? ''
        },
    },
    storage: {
        sync: {
            get(keys: string | string[], callback?: (result: Record<string, any>) => void) {
                const result: Record<string, any> = {}
                const list = typeof keys === 'string' ? [keys] : keys
                list.forEach(element => {
                    if (storage.has(element)) {
                        result[element] = storage.get(element)
                    }
                });
                callback?.(result)
                return result
            },
            remove(key: string, callBack: () => void) {
                storage.delete(key)
                callBack()
            },
            set(msg: Record<string, any>) {
                for (const key in msg) {
                    storage.set(key, msg[key])
                }
            }
        }
    },
    runtime: {
        connect({ name }: { name: string }) {
            return new Port(name)
        },
        onConnect: {
            addListener(_cb: (port: Port) => void) {
            }
        }
    },
    setTestToken() {
        storage.set("tokenInfo", tokenInfo)
    },
    sleep(mill: number) {
        return new Promise((resolve) => {
            setTimeout(() => resolve(true), mill)
        })
    }
}

class Port {
    name: string
    callBack?: MessageCallback
    onMessage = {
        addListener: (callBack: MessageCallback) => {
            this.callBack = callBack
        }
    }
    async postMessage(msg: any) {
        const backPort = new BackPort(this.callBack!)
        await (apiWrap as unknown as Record<string, (msg: any, port: any) => Promise<any>>)[this.name](msg, backPort)
    }
    constructor(name: string) {
        this.name = name
    }
}

class BackPort {
    constructor(private callBack: MessageCallback) {
    }
    postMessage(res: any) {
        this.callBack(res)
    }
}

(globalThis as any).chrome = chrome