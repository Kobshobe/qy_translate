import {BaseTrans} from '@/translator/share';
import {type ITransResult, type IWrapTransInfo} from '@/interface/trans';
import { Context } from '@/api/context';
import { SToGoogle, languages } from '@/translator/trans_base';
import { readLLMConfigs } from './llmConfigs';
import { requestLLMTranslation } from './llmTool';
import { wrapTranslator } from '@/translator/transWrap';

export class LLMTrans extends BaseTrans {
  // Page translation batches up to ~4k chars per request (see pageTransEngine's
  // engineBatchBudget); longer single texts (popup/selection) also fit here.
  maxLenght = 16384

  constructor() {
    super()
    // LLM understands language names, use direct identity mapping
    // Use the same language set as Google Translate
    const langList = ['auto', ...[...SToGoogle].map(([k]) => k)]
    const identity = langList.map(l => [l, l] as [string, string])
    this.setSELang(identity)
  }

  async CTrans(c: Context): Promise<Context> {
    const info: IWrapTransInfo = c.req
    const engineId = info.engine?.replace('llm__', '')
    const configs = await readLLMConfigs()
    const config = configs.find(cfg => cfg.id === engineId)
    if (!config) {
      c.err = '__transReqErr__'
      c.dialogMsg = { message: '__transReqErr__', type: 'i18n' }
      this.transErrToAnalytic(c, c)
      return c
    }

    // Use Baidu's language detection (same as Google Translate)
    await this.detectLang(c)
    if (c.err) {
      this.transErrToAnalytic(c, c)
      return c
    }

    try {
      const start = Date.now()
      const { translations } = await requestLLMTranslation(
        config,
        info.segments ?? [info.text],
        this.getLangName(info.from!),
        this.getLangName(info.to!),
      )
      const result: ITransResult = {
        text: translations[0],
        resultFrom: info.from || 'auto',
        resultTo: info.to || '',
        engine: info.engine || '',
      }
      if (info.segments) result.translations = translations
      c.res = result
      info.cost = Date.now() - start
      this.transOKToAnalytic(c, c)
    } catch {
      c.err = '__transReqErr__'
      c.dialogMsg = { message: '__transReqErr__', type: 'i18n' }
      this.transErrToAnalytic(c, c)
    }
    return c
  }

  private async detectLang(c: Context): Promise<void> {
    const info: IWrapTransInfo = c.req
    const langs = await this.getStorageLang()
    langs.mainLang || (langs.mainLang = 'en')
    langs.secondLang || (langs.secondLang = 'en')

    // Detect source language using Baidu (same as Google Translate)
    if (!info.from || info.from === 'auto') {
      const detectResp = await wrapTranslator.baidu.detectTextLang(new Context({ text: info.text }))
      if (detectResp.err) {
        c.err = detectResp.err
        c.toastMsg = { message: '__fetchErr__', type: 'i18n' }
        return
      }
      const baiduLang = detectResp.res.lang
      const sLang = wrapTranslator.baidu.getSLang(baiduLang)
      info.from = this.getELang(sLang) || sLang || 'en'
    }

    // Determine target language
    if (!info.to || info.to === '__auto__') {
      if (info.from === langs.mainLang) {
        info.to = langs.secondLang
      } else {
        info.to = langs.mainLang
      }
    }
  }

  private getLangName(code: string): string {
    const lang = (languages as any)[code]
    return lang?.en || code
  }
}
