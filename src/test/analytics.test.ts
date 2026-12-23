import { afterEach, expect, it, vi } from 'vitest'

afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    vi.resetModules()
})

it('skips sending Google Analytics events in development', async () => {
    vi.resetModules()
    vi.stubEnv('MODE', 'development')
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    const storageGet = vi.spyOn(chrome.storage.sync, 'get')
    const { eventToGoogle } = await import('@/utils/analytics')

    await eventToGoogle({ name: 'translation', params: {} })

    expect(fetch).not.toHaveBeenCalled()
    expect(storageGet).not.toHaveBeenCalled()
})

it('dispatches Google Analytics events in production', async () => {
    vi.resetModules()
    vi.stubEnv('MODE', 'production')
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    vi.spyOn(chrome.storage.sync, 'get').mockImplementation((_keys, callback) => {
        callback?.({ uuid: 'test-client' })
    })
    const { eventToGoogle } = await import('@/utils/analytics')

    await eventToGoogle({ name: 'translation', params: {} })

    expect(fetch).toHaveBeenCalledWith(
        expect.stringMatching(/^https:\/\/www\.google-analytics\.com\/mp\/collect\?/),
        expect.objectContaining({ method: 'POST', body: expect.stringContaining('"name":"translation"') }),
    )
})
