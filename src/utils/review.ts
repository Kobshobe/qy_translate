import { eventToGoogle } from '@/utils/analytics'

// The /reviews path lands directly on the store's reviews tab.
export const CHROME_REVIEW_URL =
    'https://chromewebstore.google.com/detail/fjldhjdclpmehigldnbgbllchcjdgccc/reviews'
export const EDGE_REVIEW_URL =
    'https://microsoftedge.microsoft.com/addons/detail/gldjnohpkhoipopkgkoepimoaoekhioo'

export type ReviewSource = 'popup' | 'floating_ball'

export function isEdgeBrowser(): boolean {
    const ua = navigator.userAgent || ''
    if (/Edg\//.test(ua)) return true
    const brands = (navigator as Navigator & {
        userAgentData?: { brands?: Array<{ brand?: string }> }
    }).userAgentData?.brands
    return Array.isArray(brands) && brands.some((item) => /Microsoft Edge/i.test(item?.brand || ''))
}

export function getReviewUrl(): string {
    return isEdgeBrowser() ? EDGE_REVIEW_URL : CHROME_REVIEW_URL
}

/** Open the store review page for the current browser and record the click. */
export function openReviewPage(source: ReviewSource): string {
    const url = getReviewUrl()
    const event = {
        name: 'toReview',
        params: {
            locale: chrome.i18n.getMessage('@@ui_locale'),
            source,
        },
    }
    if (source === 'popup') {
        // The popup closes once the new tab opens, so start the analytics
        // request first and open the store page once it has been dispatched.
        eventToGoogle(event).then(
            () => chrome.tabs.create({ url }),
            () => chrome.tabs.create({ url })
        )
    } else {
        eventToGoogle(event)
        window.open(url, '_blank')
    }
    return url
}
