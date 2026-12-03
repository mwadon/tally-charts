import { render } from '@testing-library/react'
import { draftMode } from 'next/headers'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { Analytics } from './analytics'

vi.mock('next/headers', () => ({ draftMode: vi.fn() }))
vi.mock('next/navigation', () => ({ usePathname: () => '/docs/line-chart' }))

const sendBeacon = vi.fn(() => true)
const draft = (isEnabled: boolean) =>
  vi.mocked(draftMode).mockResolvedValue({ isEnabled } as Awaited<ReturnType<typeof draftMode>>)

beforeEach(() => {
  Object.defineProperty(navigator, 'sendBeacon', { value: sendBeacon, configurable: true })
  vi.stubEnv('APP_ENV', 'production')
  vi.stubEnv('CMS_BASE_URL', 'https://cms.example.com')
  vi.stubEnv('CMS_TENANT', 'acme')
  vi.stubEnv('CMS_API_KEY', 'ek_test')
  draft(false)
})

afterEach(() => {
  vi.unstubAllEnvs()
  sendBeacon.mockClear()
  vi.mocked(draftMode).mockReset()
})

test('the live site sends one beacon with the path to /_e', async () => {
  render(await Analytics())

  expect(sendBeacon).toHaveBeenCalledTimes(1)
  expect(sendBeacon).toHaveBeenCalledWith('/_e', JSON.stringify({ path: '/docs/line-chart' }))
})

test('draft mode sends nothing', async () => {
  draft(true)

  expect(await Analytics()).toBeNull()
})

test.each([
  ['outside APP_ENV=production', 'APP_ENV', ''],
  ['without CMS_BASE_URL', 'CMS_BASE_URL', ''],
])('%s it renders nothing and does not read draft mode', async (_name, variable, value) => {
  vi.stubEnv(variable, value)

  expect(await Analytics()).toBeNull()
  expect(draftMode).not.toHaveBeenCalled()
})
