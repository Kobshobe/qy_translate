import { type IWrapTransInfo } from '@/interface/trans'
import { getFromeStorage } from '@/utils/chromeApi'
import { eventToGoogle } from '@/utils/analytics'
import { Context } from '@/api/context'
import {type IBaseResp} from '@/api/request'

export class BaseTrans {
  maxLenght: number = 2000
  SLangToELang?: Map<string, string>
  ELangToSLang?: Map<string, string>
  start = 0

  async setLangCode(c: Context): Promise<string> {
    const info: IWrapTransInfo = c.req
    info.fromCp = info.from
    info.toCp = info.to

    const langs = await getFromeStorage(['mainLang', 'secondLang'])
    langs.mainLang || (langs.mainLang = 'en');
    langs.secondLang || (langs.secondLang = 'en');

    if (!info.from || info.from === 'auto') {
      const detecteResp = await this.detectTextLang(new Context({text: c.req.text}))

      if (detecteResp.err) {
        this.setDetectLangErrResp(c, detecteResp)
        info.fromCode = undefined
        return '__transReqErr__'
      } else {
        info.fromCode = detecteResp.res.lang
      }

      info.from = this.getSLang(info.fromCode)
    } else {
      info.fromCode = this.getELang(info.from)
    }

    if (info.to && info.to !== '__auto__') {
      info.toCode = this.getELang(info.to)
    } else {
      if (info.from === langs.mainLang) {
        info.to = langs.secondLang
      } else {
        info.to = langs.mainLang
      }
      info.toCode = this.getELang(info.to)
    }

    info.isDetectedLang = true
    if (!info.from || !info.to) {
      this.setLangNotSupportResp(c)
      return '__noSupportLang__'
    } else {
      info.sFrom = this.getSLang(info.fromCode)
      info.sTo = this.getSLang(info.toCode)
    }
    return ''
  }

  async detectTextLang(c: Context): Promise<IBaseResp> {
    const resp = <IBaseResp>{res: {lang: 'en'}} // need when success
    return resp
  }

  async getStorageLang() {
    return await getFromeStorage(['mainLang', 'secondLang'])
  }

  checkTextLen(c: Context): any | null {
    const info: IWrapTransInfo = c.req
    if (info.text.length > this.maxLenght) {
      eventToGoogle({
        name: 'transTooLong',
        params: {
          engine: info.engine,
          tLen: info.text.length
        }
      })
      c.err = "textTooLong"
      c.toastMsg = {
        type: 'i18n',
        message: '__textTooLong__'
      }
    }
    return null
  }

  setSELang(SToElang: Iterable<readonly [string, string]>) {
    this.SLangToELang = new Map(SToElang)
    //@ts-ignore
    this.ELangToSLang = new Map(SToElang.map(([a, b]) => [b, a]))
  }

  /**
 * get trans engine's fromCode and toCode from standard lang sFrom and sTo.
 *
 * @param {Context} c the request context
 *
 * @returns {boolean} is set engine lang err?
 */
  setELangsFromSlangs(c: Context): boolean {
    const info: IWrapTransInfo = c.req
    info.fromCode = this.getELang(info.sFrom)
    info.toCode = this.getELang(info.sTo)
    if (info.fromCode && info.toCode) return false
    return true
  }

  zhDetect(info: IWrapTransInfo, mainLang: string, secondLang: string) {
    if (mainLang !== 'zh-CN' && mainLang !== 'zh-TW') {
      return
    }
    const sameRangeLang = ['zh-CN', 'zh-TW', 'ja']
    if (sameRangeLang.includes(secondLang)) {
      return
    }
    const re = /^[\u4E00-\u9FA5]+$/;
    if (re.test(info.text)) return;

  }

  getSLang(lang?: string): string | undefined {
    if (!lang) return ''
    return this.ELangToSLang && this.ELangToSLang.get(lang)
  }

  getELang(lang?: string): string | undefined {
    if (!lang) return ''
    return this.SLangToELang && this.SLangToELang.get(lang)
  }



  setLangNotSupportResp(c: Context, err: '__noSupportLang__' | '__onlyEnAndZh__' | '__onlyZhToZh__' = '__noSupportLang__') {
    c.err = err
    c.dialogMsg = {
      message: err,
      type: 'i18n'
    }
    eventToGoogle({
      name: 'noSupportLang',
      params: {
        engine: c.req.engine,
        tLen: c.req.text.length,
        form: c.req.from,
        to: c.req.to,
        fromCp: c.req.fromCp,
        toCp: c.req.toCp,
        context: c.req.text.slice(0, 100)
      }
    })
  }

  setDetectLangErrResp(c: Context, detected: IBaseResp) {
    if (!detected.data) {
      c.err = '__unknown__'
      c.dialogMsg = {
        message: "__reqErr__",
        type: 'i18n'
      }
    } else if (detected.err === '__fetchErr__') {
      c.err = '__fetchErr__'
      c.toastMsg = {
        message: "__fetchErr__",
        type: 'i18n'
      }
    } else {
      c.err = 'transDetectLangErr'
      c.dialogMsg = {
        message: '__transReqErr__',
        type: 'i18n'
      }
    }
  
    c.resp = detected.data

    // Keep this event useful for diagnosing provider errors without sending the
    // full request URL (which may contain the user's text) or arbitrary body.
    const responseData = detected.data && typeof detected.data === 'object'
      ? detected.data
      : undefined
    const responseUrl = typeof detected.httpResp?.url === 'string'
      ? detected.httpResp.url
      : ''
    let requestHost = ''
    try {
      requestHost = responseUrl ? new URL(responseUrl).host : ''
    } catch {
      requestHost = ''
    }
    const responseMessage = responseData?.errmsg ?? responseData?.msg ?? responseData?.message

    eventToGoogle({
      name: 'detectLangReqErr',
      params: {
        engine: c.req.engine,
        tLen: c.req.text.length,
        textPart: c.req.text.slice(0, 100),
        form: c.req.from,
        to: c.req.to,
        fromCp: c.req.fromCp,
        toCp: c.req.toCp,
        errMsg: `${detected.err || ''}_${detected.statusCode || ''}`,
        httpStatus: detected.statusCode || 0,
        httpStatusText: detected.httpResp?.statusText || '',
        contentType: detected.httpResp?.headers?.get('content-type') || '',
        responseType: detected.dataType || '',
        responseBodyLen: typeof detected.data === 'string'
          ? detected.data.length
          : detected.data == null ? 0 : JSON.stringify(detected.data).length,
        requestHost,
        providerErrno: responseData?.errno == null ? '' : String(responseData.errno).slice(0, 100),
        providerMsg: responseMessage == null ? '' : String(responseMessage).slice(0, 200),
        providerLang: responseData?.lan == null ? '' : String(responseData.lan).slice(0, 40)
      }
    })
  }

  transErrToAnalytic(c: Context, apiCtx: Context, other: any = {}) {
    const info: IWrapTransInfo = c.req
    const responseInfo = apiCtx.resp as any
    if (info.type === 'pageTrans') return
    const params = {
      from: info.from,
      to: info.to,
      type: info.type,
      textLenght: info.text.length,
      cost: info.cost,
      errMsg: `${info.engine}_${apiCtx.err}`,
      transMode: info.mode,
      engine: info.engine,
      respErr: apiCtx.err,
      httpStatus: responseInfo?.code || responseInfo?.statusCode || 0,
      httpStatusText: String(responseInfo?.statusText || '').slice(0, 100),
      contentType: String(responseInfo?.contentType || '').slice(0, 100),
      responseType: String(responseInfo?.dataType || '').slice(0, 40),
      responseBodyLen: responseInfo?.bodyLen || 0,
      providerMsg: String(responseInfo?.msg || '').slice(0, 200),
      providerDetail: String(responseInfo?.detail || '').slice(0, 500),
    }
    other && (Object.assign(params, other))
    eventToGoogle({
      name: 'transErr',
      params
    })
  }

  transOKToAnalytic(c: Context, respCtx: Context, other: any = {}) {
    const info: IWrapTransInfo = c.req
    if (info.type === 'pageTrans') return
    const params = {
      from: info.from,
      to: info.to,
      type: info.type,
      tLen: info.text.length,
      cost: info.cost,
      transMode: info.mode,
      engine: info.engine,
      changeEngine: info.extraMsg && info.extraMsg.get('__changeEngine__')
    }
    other && (Object.assign(params, other))
    eventToGoogle({
      name: 'transOK',
      params
    })
  }

  startTiming() {
    this.start = new Date().valueOf()
  }

  getCost(c: Context) {
    c.req.cost = new Date().valueOf() - this.start
  }
}
