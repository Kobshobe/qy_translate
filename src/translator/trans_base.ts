import { llmProviderIconTypes, inferLLMProviderFromUrl } from './llmProviders'
import { defaultTransEngine } from '@/config'
import type { ITransEngine, ILLMConfig } from '@/interface/trans'

export const engines:any = [
  {
    code: '__commonTrans__',
    engines: {
      bing: {
        code: 'bing__common'
      },
      google: {
        code: 'ggTrans__common'
      },
    }
  },
  {
    code: '__llm__',
    engines: {}
  }
]

function isSupportedEngine(engine: string, llmConfigs: ILLMConfig[]): boolean {
  if (engine.startsWith('llm__')) {
    return llmConfigs.some(cfg => 'llm__' + cfg.id === engine)
  }
  return engines.some((group: any) =>
    Object.values(group.engines).some((e: any) => e.code === engine)
  )
}

// Engines dropped by an upgrade stay in sync storage, so the fix is persisted to keep reports clean.
export async function resolveTransEngine(): Promise<ITransEngine> {
  const conf = await new Promise<Record<string, any>>(resolve =>
    chrome.storage.sync.get(['transEngine', 'llmConfigs'], resolve)
  )
  const engine: string = conf.transEngine
  if (engine && isSupportedEngine(engine, conf.llmConfigs || [])) {
    return engine as ITransEngine
  }
  chrome.storage.sync.set({ transEngine: defaultTransEngine })
  return defaultTransEngine
}

export function getTransEngineIcon(engine:string) :string {
  switch (engine) {
    case 'ggTrans__common':
      return 'google_engine'
    case 'bing__common':
      return 'bing_engine'
    default:
      if (engine?.startsWith('llm__')) return 'icon-gengduo1'
      return 'icon-gengduo1'
  }
}

/**
 * Parse the provider from an LLM engine code.
 * Engine ids are `<provider>_<uuid>` when added from a preset, `unknown_<uuid>`
 * when added manually, or a legacy plain `<uuid>`.
 * @returns provider id ('deepseek', 'openai', ... 'unknown') or '' if not an LLM engine
 */
export function getLLMProviderFromEngine(engine: string): string {
  if (!engine?.startsWith('llm__')) return ''
  const suffix = engine.slice('llm__'.length)
  const provider = suffix.split('_')[0]
  if (provider && llmProviderIconTypes[provider]) return provider
  return 'unknown'
}

/**
 * Resolve the provider icon type (SvgIcon type, e.g. 'llm_openai') for an engine.
 * For LLM engines: provider prefix in the engine id first, then the stored
 * provider field, then inference from the config's apiUrl (legacy configs).
 * @returns '' when no provider icon applies (caller falls back to generic icon)
 */
export async function getLLMProviderIconType(engine: string): Promise<string> {
  if (!engine?.startsWith('llm__')) return ''
  const suffix = engine.slice('llm__'.length)
  const provider = getLLMProviderFromEngine(engine)
  if (provider !== 'unknown') {
    return llmProviderIconTypes[provider]
  }
  // unknown prefix or legacy plain-uuid id: look up the config for a better guess
  try {
    const result = await chrome.storage.sync.get('llmConfigs')
    const configs: any[] = result.llmConfigs || []
    const config = configs.find(cfg => cfg.id === suffix)
    if (config) {
      const byField = config.provider && llmProviderIconTypes[config.provider]
      if (byField) return byField
      const inferred = inferLLMProviderFromUrl(config.apiUrl || '')
      if (inferred) return llmProviderIconTypes[inferred]
    }
  } catch (e) {
    // storage unavailable — fall through to no icon
  }
  return ''
}

/**
 * 语言 → Unicode Script 映射
 * 用于判断文本是否属于某语言（页面翻译时跳过已为目标语言的段落）
 *
 * 新增语种时在此处添加正则即可，
 * 正则匹配该语言的主要 Unicode 编码区块。
 */
export const langToScript: Record<string, RegExp> = {
  'zh-CN': /[\u4e00-\u9fff\u3400-\u4dbf]/,   // 汉字（CJK 统一表意文字）
  'zh-TW': /[\u4e00-\u9fff\u3400-\u4dbf]/,   // 同 zh-CN，共用汉字区块
  'zh':    /[\u4e00-\u9fff\u3400-\u4dbf]/,   // 中文通用
  'ja':    /[\u3040-\u309f\u30a0-\u30ff\u4e00-\u9fff]/,  // 平假名 + 片假名 + 汉字
  'ko':    /[\uac00-\ud7af\u1100-\u11ff]/,  // 韩文音节 + 谚文
  'ru':    /[\u0400-\u04ff]/,  // 西里尔字母
  'ar':    /[\u0600-\u06ff]/,  // 阿拉伯字母
  'th':    /[\u0e00-\u0e7f]/,  // 泰文
  'hi':    /[\u0900-\u097f]/,  // 天城文（印地语）
  'he':    /[\u0590-\u05ff]/,  // 希伯来文
  'el':    /[\u0370-\u03ff]/,  // 希腊文
}

/**
 * 判断文本语言是否与目标语言相同
 * @param text  待检测文本
 * @param targetLang  目标语言代码（如 'zh-CN', 'ja'）
 * @returns true 表示文本已是目标语言
 */
export function isTargetLangText(text: string, targetLang: string): boolean {
  if (targetLang === 'auto' || targetLang === '__auto__') return false
  const re = langToScript[targetLang]
  if (!re) return false
  // 使用带 g 标志的正则，获取所有匹配字符数
  const reGlobal = new RegExp(re.source, 'g')
  const matched = text.match(reGlobal)
  if (!matched) return false
  // matched.length 为匹配到的字符个数
  const ratio = matched.length / text.length
  return ratio > 0.3
}


export const languages = {
    auto: { en: 'auto detect', 'zh-CN': '自动检测', ja: '自動検出', fr: 'détection auto'},
    __auto__: { en: 'auto exchange', 'zh-CN': '智能转换', ja: '自動変換', fr: 'échange auto'},
    en: { en: 'English', 'zh-CN': '英文', ja: '英語', fr: 'Anglais'},
    'zh-CN': { en: 'Chinese', 'zh-CN': '简体中文', ja: '中国語（簡体）', fr: 'Chinois (simplifié)'},
    ja: { en: 'Japanese', 'zh-CN': '日语', ja: '日本語', fr: 'Japonais'},
    ko: { en: 'Korean', 'zh-CN': '韩语', ja: '韓国語', fr: 'Coréen'},
    fr: { en: 'French', 'zh-CN': '法语', ja: 'フランス語', fr: 'Français'},
    de: { en: 'German', 'zh-CN': '德语', ja: 'ドイツ語', fr: 'Allemand'},
    es: { en: 'Spanish', 'zh-CN': '西班牙语', ja: 'スペイン語', fr: 'Espagnol'},
    ru: { en: 'Russian', 'zh-CN': '俄语', ja: 'ロシア語', fr: 'Russe'},
    'zh-TW': { en: 'Chinese(TW)', 'zh-CN': '繁体中文', ja: '中国語（繁体）', fr: 'Chinois (traditionnel)'},
    th: { en: 'Thai', 'zh-CN': '泰语', ja: 'タイ語', fr: 'Thaï'},
    af: { en: 'Afrikaans', 'zh-CN': '南非荷兰语', ja: 'アフリカーンス語', fr: 'Afrikaans'},
    am: { en: 'Amharic', 'zh-CN': '阿姆哈拉语', ja: 'アムハラ語', fr: 'Amharique'},
    ar: { en: 'Arabic', 'zh-CN': '阿拉伯语', ja: 'アラビア語', fr: 'Arabe'},
    az: { en: 'Azerbaijani', 'zh-CN': '阿塞拜疆语', ja: 'アゼルバイジャン語', fr: 'Azéri'},
    be: { en: 'Belarusian', 'zh-CN': '白俄罗斯语', ja: 'ベラルーシ語', fr: 'Biélorusse'},
    bg: { en: 'Bulgarian', 'zh-CN': '保加利亚语', ja: 'ブルガリア語', fr: 'Bulgare'},
    bn: { en: 'Bengali', 'zh-CN': '孟加拉语', ja: 'ベンガル語', fr: 'Bengali'},
    bs: { en: 'Bosnian', 'zh-CN': '波斯尼亚语', ja: 'ボスニア語', fr: 'Bosniaque'},
    ca: { en: 'Catalan', 'zh-CN': '加泰罗尼亚语', ja: 'カタルーニャ語', fr: 'Catalan'},
    ceb: { en: 'Cebuano', 'zh-CN': '宿务语', ja: 'セブアノ語', fr: 'Cebuano'},
    co: { en: 'Corsican', 'zh-CN': '科西嘉语', ja: 'コルシカ語', fr: 'Corse'},
    cs: { en: 'Czech', 'zh-CN': '捷克语', ja: 'チェコ語', fr: 'Tchèque'},
    cy: { en: 'Welsh', 'zh-CN': '威尔士语', ja: 'ウェールズ語', fr: 'Gallois'},
    da: { en: 'Danish', 'zh-CN': '丹麦语', ja: 'デンマーク語', fr: 'Danois'},
    el: { en: 'Greek', 'zh-CN': '希腊语', ja: 'ギリシャ語', fr: 'Grec'},
    eo: { en: 'Esperanto', 'zh-CN': '世界语', ja: 'エスペラント語', fr: 'Espéranto'},
    et: { en: 'Estonian', 'zh-CN': '爱沙尼亚语', ja: 'エストニア語', fr: 'Estonien'},
    eu: { en: 'Basque', 'zh-CN': '巴斯克语', ja: 'バスク語', fr: 'Basque'},
    fa: { en: 'Persian', 'zh-CN': '波斯语', ja: 'ペルシア語', fr: 'Persan'},
    fi: { en: 'Finnish', 'zh-CN': '芬兰', ja: 'フィンランド語', fr: 'Finnois'},
    fy: { en: 'Frisian', 'zh-CN': '弗里西亚语', ja: 'フリジア語', fr: 'Frison'},
    ga: { en: 'Irish', 'zh-CN': '爱尔兰语', ja: 'アイルランド語', fr: 'Irlandais'},
    gd: { en: 'Scots Gaelic', 'zh-CN': '苏格兰语', ja: 'スコットランド・ゲール語', fr: 'Gaélique écossais'},
    gl: { en: 'Galician', 'zh-CN': '加利西亚语', ja: 'ガリシア語', fr: 'Galicien'},
    gu: { en: 'Gujarati', 'zh-CN': '古吉拉特语', ja: 'グジャラート語', fr: 'Gujarati'},
    ha: { en: 'Hausa', 'zh-CN': 'Hausa.', ja: 'ハウサ語', fr: 'Haoussa'},
    haw: { en: 'Hawaiian', 'zh-CN': '夏威夷语', ja: 'ハワイ語', fr: 'Hawaïen'},
    he: { en: 'Hebrew', 'zh-CN': '希伯来语', ja: 'ヘブライ語', fr: 'Hébreu'},
    hi: { en: 'Hindi', 'zh-CN': '印地语', ja: 'ヒンディー語', fr: 'Hindi'},
    hmn: { en: 'Hmong', 'zh-CN': '苗语', ja: 'モン語', fr: 'Hmong'},
    hr: { en: 'Croatian', 'zh-CN': '克罗地亚语', ja: 'クロアチア語', fr: 'Croate'},
    ht: { en: 'Haitian', 'zh-CN': '海地语', ja: 'ハイチ語', fr: 'Créole haïtien'},
    hu: { en: 'Hungarian', 'zh-CN': '匈牙利语', ja: 'ハンガリー語', fr: 'Hongrois'},
    hy: { en: 'Armenian', 'zh-CN': '亚美尼亚语', ja: 'アルメニア語', fr: 'Arménien'},
    id: { en: 'Indonesian', 'zh-CN': '印尼语', ja: 'インドネシア語', fr: 'Indonésien'},
    is: { en: 'Icelandic', 'zh-CN': '冰岛语', ja: 'アイスランド語', fr: 'Islandais'},
    it: { en: 'Italian', 'zh-CN': '意大利语', ja: 'イタリア語', fr: 'Italien'},
    iw: { en: 'Hebrew', 'zh-CN': '希伯来语', ja: 'ヘブライ語', fr: 'Hébreu'},
    jw: { en: 'Javanese', 'zh-CN': '爪哇语', ja: 'ジャワ語', fr: 'Javanais'},
    ka: { en: 'Georgian', 'zh-CN': '格鲁吉亚语', ja: 'グルジア語', fr: 'Géorgien'},
    kk: { en: 'Kazakh', 'zh-CN': '哈萨克', ja: 'カザフ語', fr: 'Kazakh'},
    km: { en: 'Khmer', 'zh-CN': '高棉', ja: 'クメール語', fr: 'Khmer'},
    kn: { en: 'Kannada', 'zh-CN': '凯纳达', ja: 'カンナダ語', fr: 'Kannada'},
    ku: {en: 'Kurdish','zh-CN': '库尔德', ja: 'クルド語', fr: 'Kurde'},
    ky: { en: 'Kyrgyz', 'zh-CN': '吉尔吉斯语', ja: 'キルギス語', fr: 'Kirghize'},
    la: { en: 'Latin', 'zh-CN': '拉丁语', ja: 'ラテン語', fr: 'Latin'},
    lb: { en: 'Luxembourgish', 'zh-CN': '卢森堡语', ja: 'ルクセンブルク語', fr: 'Luxembourgeois'},
    lo: { en: 'Lao', 'zh-CN': '老挝', ja: 'ラオ語', fr: 'Laotien'},
    lt: { en: 'Lithuanian', 'zh-CN': '立陶宛语', ja: 'リトアニア語', fr: 'Lituanien'},
    lv: { en: 'Latvian', 'zh-CN': '拉脱维亚语', ja: 'ラトビア語', fr: 'Letton'},
    mg: { en: 'Malagasy', 'zh-CN': '马尔加什', ja: 'マダガスカル語', fr: 'Malgache'},
    mi: { en: 'Maori', 'zh-CN': '毛利语', ja: 'マオリ語', fr: 'Māori'},
    mk: { en: 'Macedonian', 'zh-CN': '马其顿语', ja: 'マケドニア語', fr: 'Macédonien'},
    ml: { en: 'Malayalam', 'zh-CN': '马拉雅拉姆', ja: 'マラヤーラム語', fr: 'Malayalam'},
    mn: { en: 'Mongolian', 'zh-CN': '蒙古语', ja: 'モンゴル語', fr: 'Mongol'},
    mr: { en: 'Marathi', 'zh-CN': '马拉地语', ja: 'マラーティー語', fr: 'Marathi'},
    ms: { en: 'Malay', 'zh-CN': '马来语', ja: 'マレー語', fr: 'Malais'},
    mt: { en: 'Maltese', 'zh-CN': '马耳他语', ja: 'マルタ語', fr: 'Maltais'},
    my: { en: 'Myanmar', 'zh-CN': '缅甸语', ja: 'ミャンマー語', fr: 'Birman'},
    ne: { en: 'Nepali', 'zh-CN': '尼泊尔语', ja: 'ネパール語', fr: 'Népalais'},
    nl: { en: 'Dutch', 'zh-CN': '荷兰语', ja: 'オランダ語', fr: 'Néerlandais'},
    no: { en: 'Norwegian', 'zh-CN': '挪威语', ja: 'ノルウェー語', fr: 'Norvégien'},
    ny: { en: 'Chichewa', 'zh-CN': 'Chichewa.', ja: 'チェワ語', fr: 'Chichewa'},
    pa: { en: 'Punjabi', 'zh-CN': '旁遮普语', ja: 'パンジャブ語', fr: 'Pendjabi'},
    pl: { en: 'Polish', 'zh-CN': '波兰语', ja: 'ポーランド語', fr: 'Polonais'},
    ps: { en: 'Pashto', 'zh-CN': '普什图语', ja: 'パシュトー語', fr: 'Pachto'},
    pt: { en: 'Portuguese', 'zh-CN': '葡萄牙语', ja: 'ポルトガル語', fr: 'Portugais'},
    ro: { en: 'Romanian', 'zh-CN': '罗马尼亚语', ja: 'ルーマニア語', fr: 'Roumain'},
    sd: { en: 'Sindhi', 'zh-CN': '信德语', ja: 'シンド語', fr: 'Sindhi'},
    si: { en: 'Sinhala', 'zh-CN': '僧伽罗语', ja: 'シンハラ語', fr: 'Cinghalais'},
    sk: { en: 'Slovak', 'zh-CN': '斯洛伐克语', ja: 'スロバキア語', fr: 'Slovaque'},
    sl: { en: 'Slovenian', 'zh-CN': '斯洛文尼亚语', ja: 'スロベニア語', fr: 'Slovène'},
    sm: { en: 'Samoan', 'zh-CN': '萨摩亚语', ja: 'サモア語', fr: 'Samoan'},
    sn: { en: 'Shona', 'zh-CN': 'Shona', ja: 'ショナ語', fr: 'Shona'},
    so: { en: 'Somali', 'zh-CN': '索马里语', ja: 'ソマリ語', fr: 'Somali'},
    sq: { en: 'Albanian', 'zh-CN': '阿尔巴尼亚语', ja: 'アルバニア語', fr: 'Albanais'},
    sr: { en: 'Serbian', 'zh-CN': '塞尔维亚语', ja: 'セルビア語', fr: 'Serbe'},
    st: { en: 'Sesotho', 'zh-CN': '索托托', ja: 'ソト語', fr: 'Sesotho'},
    su: { en: 'Sundanese', 'zh-CN': '巽他语', ja: 'スンダ語', fr: 'Soundanais'},
    sv: { en: 'Swedish', 'zh-CN': '瑞典语', ja: 'スウェーデン語', fr: 'Suédois'},
    sw: { en: 'Swahili', 'zh-CN': '斯瓦希里语', ja: 'スワヒリ語', fr: 'Swahili'},
    ta: { en: 'Tamil', 'zh-CN': '泰米尔', ja: 'タミル語', fr: 'Tamoul'},
    te: { en: 'Telugu', 'zh-CN': '泰卢固语', ja: 'テルグ語', fr: 'Télougou'},
    tg: { en: 'Tajik', 'zh-CN': '塔吉克语', ja: 'タジク語', fr: 'Tadjik'},
    tl: { en: 'Filipino', 'zh-CN': '菲律宾语', ja: 'フィリピノ語', fr: 'Philippin'},
    tr: { en: 'Turkish', 'zh-CN': '土耳其语', ja: 'トルコ語', fr: 'Turc'},
    uk: { en: 'Ukrainian', 'zh-CN': '乌克兰语', ja: 'ウクライナ語', fr: 'Ukrainien'},
    ur: { en: 'Urdu', 'zh-CN': '乌尔都语', ja: 'ウルドゥー語', fr: 'Ourdou'},
    uz: { en: 'Uzbek', 'zh-CN': '乌兹别克语', ja: 'ウズベク語', fr: 'Ouzbek'},
    vi: { en: 'Vietnamese', 'zh-CN': '越南语', ja: 'ベトナム語', fr: 'Vietnamien'},
    xh: { en: 'Xhosa', 'zh-CN': '科萨', ja: 'コサ語', fr: 'Xhosa'},
    yi: { en: 'Yiddish', 'zh-CN': '意第绪语', ja: 'イディッシュ語', fr: 'Yiddish'},
    yo: { en: 'Yoruba', 'zh-CN': '约鲁巴语', ja: 'ヨルバ語', fr: 'Yoruba'},
    zu: { en: 'Zulu', 'zh-CN': '祖鲁', ja: 'ズールー語', fr: 'Zoulou'}
}



export const SToBaidu:Iterable<readonly [string, string]> = [
  [ 'auto', 'auto' ], [ 'zh-CN', 'zh' ], [ 'zh-TW', 'cht' ], [ 'af', 'afr' ],
  [ 'am', 'amh' ],    [ 'ar', 'ara' ],   [ 'az', 'aze' ],    [ 'be', 'bel' ],
  [ 'bg', 'bul' ],    [ 'bn', 'ben' ],   [ 'bs', 'bos' ],    [ 'ca', 'cat' ],
  [ 'ceb', 'ceb' ],   [ 'co', 'cos' ],   [ 'cs', 'cs' ],     [ 'cy', 'wel' ],
  [ 'da', 'dan' ],    [ 'de', 'de' ],    [ 'el', 'el' ],     [ 'en', 'en' ],
  [ 'eo', 'epo' ],    [ 'es', 'spa' ],   [ 'et', 'est' ],    [ 'eu', 'baq' ],
  [ 'fa', 'per' ],    [ 'fi', 'fin' ],   [ 'fr', 'fra' ],    [ 'ga', 'gle' ],
  [ 'gd', 'gla' ],    [ 'gl', 'glg' ],   [ 'gu', 'guj' ],    [ 'ha', 'hau' ],
  [ 'haw', 'haw' ],   [ 'he', 'heb' ],   [ 'hi', 'hi' ],     [ 'hmn', 'hmn' ],
  [ 'hr', 'hrv' ],    [ 'ht', 'ht' ],    [ 'hu', 'hu' ],     [ 'hy', 'arm' ],
  [ 'id', 'id' ],     [ 'ig', 'ibo' ],   [ 'is', 'ice' ],    [ 'it', 'it' ],
  [ 'iw', 'heb' ],    [ 'ja', 'jp' ],    [ 'jw', 'jav' ],    [ 'ka', 'geo' ],
  [ 'km', 'hkm' ],    [ 'ko', 'kor' ],   [ 'ku', 'kur' ],    [ 'ky', 'kir' ],
  [ 'la', 'lat' ],    [ 'lb', 'ltz' ],   [ 'lo', 'lao' ],    [ 'lt', 'lit' ],
  [ 'lv', 'lav' ],    [ 'mi', 'mao' ],   [ 'mk', 'mac' ],    [ 'ml', 'mal' ],
  [ 'mr', 'mar' ],    [ 'ms', 'may' ],   [ 'mt', 'mlt' ],    [ 'my', 'bur' ],
  [ 'ne', 'nep' ],    [ 'nl', 'nl' ],    [ 'no', 'nor' ],    [ 'pa', 'pan' ],
  [ 'pl', 'pl' ],     [ 'ps', 'pus' ],   [ 'pt', 'pt' ],     [ 'ro', 'rom' ],
  [ 'ru', 'ru' ],     [ 'sd', 'snd' ],   [ 'si', 'sin' ],    [ 'sk', 'sk' ],
  [ 'sl', 'slo' ],    [ 'sm', 'sm' ],    [ 'so', 'som' ],    [ 'sq', 'alb' ],
  [ 'sr', 'srp' ],    [ 'su', 'sun' ],   [ 'sv', 'swe' ],    [ 'sw', 'swa' ],
  [ 'ta', 'tam' ],    [ 'te', 'tel' ],   [ 'tg', 'tgk' ],    [ 'th', 'th' ],
  [ 'tl', 'fil' ],    [ 'tr', 'tr' ],    [ 'uk', 'ukr' ],    [ 'ur', 'urd' ],
  [ 'vi', 'vie' ],    [ 'xh', 'xho' ],   [ 'yi', 'yid' ],    [ 'yo', 'yor' ],
  [ 'zu', 'zul' ],
]

export const SToGoogle: Iterable<readonly [string, string]> = [
  [ 'auto', 'auto' ], [ 'zh-CN', 'zh-CN' ], [ 'zh-TW', 'zh-TW' ],
      [ 'af', 'af' ],     [ 'am', 'am' ],       [ 'ar', 'ar' ],
      [ 'az', 'az' ],     [ 'be', 'be' ],       [ 'bg', 'bg' ],
      [ 'bn', 'bn' ],     [ 'bs', 'bs' ],       [ 'ca', 'ca' ],
      [ 'ceb', 'ceb' ],   [ 'co', 'co' ],       [ 'cs', 'cs' ],
      [ 'cy', 'cy' ],     [ 'da', 'da' ],       [ 'de', 'de' ],
      [ 'el', 'el' ],     [ 'en', 'en' ],       [ 'eo', 'eo' ],
      [ 'es', 'es' ],     [ 'et', 'et' ],       [ 'eu', 'eu' ],
      [ 'fa', 'fa' ],     [ 'fi', 'fi' ],       [ 'fr', 'fr' ],
      [ 'fy', 'fy' ],     [ 'ga', 'ga' ],       [ 'gd', 'gd' ],
      [ 'gl', 'gl' ],     [ 'gu', 'gu' ],       [ 'ha', 'ha' ],
      [ 'haw', 'haw' ],   [ 'he', 'he' ],       [ 'hi', 'hi' ],
      [ 'hmn', 'hmn' ],   [ 'hr', 'hr' ],       [ 'ht', 'ht' ],
      [ 'hu', 'hu' ],     [ 'hy', 'hy' ],       [ 'id', 'id' ],
      [ 'ig', 'ig' ],     [ 'is', 'is' ],       [ 'it', 'it' ],
      [ 'iw', 'iw' ],     [ 'ja', 'ja' ],       [ 'jw', 'jw' ],
      [ 'ka', 'ka' ],     [ 'kk', 'kk' ],       [ 'km', 'km' ],
      [ 'kn', 'kn' ],     [ 'ko', 'ko' ],       [ 'ku', 'ku' ],
      [ 'ky', 'ky' ],     [ 'la', 'la' ],       [ 'lb', 'lb' ],
      [ 'lo', 'lo' ],     [ 'lt', 'lt' ],       [ 'lv', 'lv' ],
      [ 'mg', 'mg' ],
      [ 'mi', 'mi' ], [ 'mk', 'mk' ], [ 'ml', 'ml' ],
      [ 'mn', 'mn' ], [ 'mr', 'mr' ], [ 'ms', 'ms' ],
      [ 'mt', 'mt' ], [ 'my', 'my' ], [ 'ne', 'ne' ],
      [ 'nl', 'nl' ], [ 'no', 'no' ], [ 'ny', 'ny' ],
      [ 'pa', 'pa' ], [ 'pl', 'pl' ], [ 'ps', 'ps' ],
      [ 'pt', 'pt' ], [ 'ro', 'ro' ], [ 'ru', 'ru' ],
      [ 'sd', 'sd' ], [ 'si', 'si' ], [ 'sk', 'sk' ],
      [ 'sl', 'sl' ], [ 'sm', 'sm' ], [ 'sn', 'sn' ],
      [ 'so', 'so' ], [ 'sq', 'sq' ], [ 'sr', 'sr' ],
      [ 'st', 'st' ], [ 'su', 'su' ], [ 'sv', 'sv' ],
      [ 'sw', 'sw' ], [ 'ta', 'ta' ], [ 'te', 'te' ],
      [ 'tg', 'tg' ], [ 'th', 'th' ], [ 'tl', 'tl' ],
      [ 'tr', 'tr' ], [ 'uk', 'uk' ], [ 'ur', 'ur' ],
      [ 'uz', 'uz' ], [ 'vi', 'vi' ], [ 'xh', 'xh' ],
      [ 'yi', 'yi' ], [ 'yo', 'yo' ], [ 'zu', 'zu' ]
]

export const LangSysToBing:Iterable<readonly [string, string]> = [
  ["auto", "auto-detect"],
  ["ar", "ar"],
  ["ga", "ga"],
  ["et", "et"],
  ["or", "or"],
  ["bg", "bg"],
  ["is", "is"],
  ["pl", "pl"],
  ["bs", "bs-Latn"],
  ["fa", "fa"],
  ["prs", "prs"],
  ["da", "da"],
  ["de", "de"],
  ["ru", "ru"],
  ["fr", "fr"],
  ["zh-TW", "zh-Hant"],
  ["fil", "fil"],
  ["fj", "fj"],
  ["fi", "fi"],
  ["gu", "gu"],
  ["kk", "kk"],
  ["ht", "ht"],
  ["ko", "ko"],
  ["nl", "nl"],
  ["ca", "ca"],
  ["zh-CN", "zh-Hans"],
  ["cs", "cs"],
  ["kn", "kn"],
  ["otq", "otq"],
  ["tlh", "tlh"],
  ["hr", "hr"],
  ["lv", "lv"],
  ["lt", "lt"],
  ["ro", "ro"],
  ["mg", "mg"],
  ["mt", "mt"],
  ["mr", "mr"],
  ["ml", "ml"],
  ["ms", "ms"],
  ["mi", "mi"],
  ["bn", "bn-BD"],
  ["hmn", "mww"],
  ["af", "af"],
  ["pa", "pa"],
  ["pt", "pt"],
  ["ps", "ps"],
  ["ja", "ja"],
  ["sv", "sv"],
  ["sm", "sm"],
  ["sr-Latn", "sr-Latn"],
  ["sr-Cyrl", "sr-Cyrl"],
  ["no", "nb"],
  ["sk", "sk"],
  ["sl", "sl"],
  ["sw", "sw"],
  ["ty", "ty"],
  ["te", "te"],
  ["ta", "ta"],
  ["th", "th"],
  ["to", "to"],
  ["tr", "tr"],
  ["cy", "cy"],
  ["ur", "ur"],
  ["uk", "uk"],
  ["es", "es"],
  ["he", "iw"],
  ["el", "el"],
  ["hu", "hu"],
  ["it", "it"],
  ["hi", "hi"],
  ["id", "id"],
  ["en", "en"],
  ["yua", "yua"],
  ["yue", "yua"],
  ["vi", "vi"],
  ["ku", "ku"],
  ["kmr", "kmr"],
]

