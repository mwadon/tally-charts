// @vitest-environment node
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { POST } from './route'

const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>()

const beacon = () =>
  new Request('http://localhost/_e', {
    method: 'POST',
    headers: { 'user-agent': 'TestAgent/1.0', 'x-forwarded-for': '203.0.113.7, 10.0.0.1' },
    body: JSON.stringify({ path: '/docs/line-chart' }),
  })

beforeEach(() => {
  fetchMock.mockResolvedValue(new Response(null, { status: 202 }))
  vi.stubGlobal('fetch', fetchMock)
  vi.stubEnv('APP_ENV', 'production')
  vi.stubEnv('CMS_BASE_URL', 'https://cms.example.com/')
  vi.stubEnv('CMS_TENANT', 'acme')
  vi.stubEnv('CMS_API_KEY', 'ek_test')
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  fetchMock.mockReset()
})

test('the live site forwards the beacon to the CMS with the key, the IP and the User-Agent', async () => {
  const response = await POST(beacon())

  expect(response.status).toBe(204)
  expect(response.headers.get('cache-control')).toBe('no-store')
  expect(fetchMock).toHaveBeenCalledTimes(1)
  const [url, init] = fetchMock.mock.calls[0] ?? []
  if (!init) throw new Error('no request to the CMS')
  expect(url).toBe('https://cms.example.com/api/v1/delivery/analytics')
  expect(init.method).toBe('POST')
  expect(init.body).toBe('{"path":"/docs/line-chart"}')
  expect(init.headers).toMatchObject({
    Authorization: 'Bearer ek_test',
    'X-Tenant-Slug': 'acme',
    'X-Analytics-Ip': '203.0.113.7',
    'X-Analytics-Ua': 'TestAgent/1.0',
  })
})

test('a failing CMS is still a 204', async () => {
  fetchMock.mockRejectedValue(new Error('down'))

  expect((await POST(beacon())).status).toBe(204)
})

test.each([
  ['outside APP_ENV=production', 'APP_ENV', ''],
  ['without CMS_BASE_URL', 'CMS_BASE_URL', ''],
  ['without CMS_API_KEY', 'CMS_API_KEY', ''],
])('%s it answers 204 and forwards nothing', async (_name, variable, value) => {
  vi.stubEnv(variable, value)

  const response = await POST(beacon())

  expect(response.status).toBe(204)
  expect(response.headers.get('cache-control')).toBe('no-store')
  expect(fetchMock).not.toHaveBeenCalled()
})
