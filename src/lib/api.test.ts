import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  API_BASE_URL,
  ApiError,
  apiRequest,
  humanStatus,
  isIllustration,
  money,
  offeringImage,
} from './api'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('shop API formatting', () => {
  it('formats cents as U.S. currency', () => {
    expect(money(1500)).toBe('$15.00')
  })

  it('finds a shipped picture on this site and an uploaded one on the API', () => {
    expect(offeringImage('/offerings/a.webp')).toBe('/offerings/a.webp')
    expect(offeringImage('/offering-pictures/abc')).toBe(
      `${API_BASE_URL}/offering-pictures/abc`,
    )
    expect(isIllustration('/offerings/a.webp')).toBe(true)
    expect(isIllustration('/offering-pictures/abc')).toBe(false)
  })

  it('turns order states into readable labels', () => {
    expect(humanStatus('donation_confirmed')).toBe('donation confirmed')
  })
})

describe('apiRequest', () => {
  it('lets a file upload set its own content type', async () => {
    const fetchMock = vi.fn(async () => new Response('{}', { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    await apiRequest('/x', { method: 'PUT', body: new FormData() })
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(init.headers).not.toHaveProperty('Content-Type')
  })

  it('passes on the code a refusal carries', async () => {
    vi.stubGlobal(
      'fetch',
      async () =>
        new Response(JSON.stringify({ code: 'X', message: 'No.' }), {
          status: 429,
        }),
    )
    await expect(apiRequest('/x')).rejects.toMatchObject({
      status: 429,
      code: 'X',
      message: 'No.',
    })
  })

  it('adds a time limit only when asked', async () => {
    const fetchMock = vi
      .fn()
      .mockImplementation(() =>
        Promise.resolve(new Response(JSON.stringify({ ok: true }))),
      )
    vi.stubGlobal('fetch', fetchMock)
    await apiRequest('/plain')
    await apiRequest('/limited', { timeoutMs: 5000 })
    const init = (index: number) =>
      (fetchMock.mock.calls[index] as [string, RequestInit])[1]
    expect(init(0).signal).toBeUndefined()
    expect(init(1).signal).toBeInstanceOf(AbortSignal)
    expect(init(1)).not.toHaveProperty('timeoutMs')
  })

  it('uses the fallback API URL and preserves caller headers', async () => {
    vi.stubEnv('VITE_API_BASE_URL', '')
    vi.resetModules()
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ ok: true })))
    vi.stubGlobal('fetch', fetchMock)
    const { apiRequest: requestWithFallback } = await import('./api')

    await expect(
      requestWithFallback('/resource', {
        method: 'POST',
        body: '{}',
        token: 'member-token',
        guestToken: 'guest-token',
        headers: { 'Content-Type': 'application/problem+json', 'X-Test': '1' },
      }),
    ).resolves.toEqual({ ok: true })
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:3001/api/v1/resource',
      expect.objectContaining({
        method: 'POST',
        headers: {
          'Content-Type': 'application/problem+json',
          Authorization: 'Bearer member-token',
          'X-Cart-Token': 'guest-token',
          'X-Test': '1',
        },
      }),
    )
  })

  it('omits optional headers and returns no content responses', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(apiRequest('/empty')).resolves.toBeUndefined()
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ headers: {} })
  })

  it.each([
    [{ message: ['First.', 'Second.'] }, 'First. Second.'],
    [{ message: 'Specific failure.' }, 'Specific failure.'],
    [{}, 'Request failed with status 400.'],
  ])('uses API error payloads when available', async (payload, message) => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify(payload), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    )

    const error = await apiRequest('/failure').catch((cause: unknown) => cause)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ message, status: 400 })
  })

  it('keeps the status message when an error response is not JSON', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('not-json', { status: 503 })),
    )

    await expect(apiRequest('/failure')).rejects.toMatchObject({
      message: 'Request failed with status 503.',
      status: 503,
    })
  })
})
