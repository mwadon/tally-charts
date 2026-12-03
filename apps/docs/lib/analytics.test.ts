import { expect, test } from 'vitest'
import { analyticsConfig } from './analytics'

const env = {
  APP_ENV: 'production',
  CMS_BASE_URL: 'https://cms.example.com',
  CMS_TENANT: 'acme',
  CMS_API_KEY: 'ek_test',
}

test('the live site with a CMS has a config', () => {
  expect(analyticsConfig(env)).toEqual({
    baseUrl: 'https://cms.example.com',
    tenantSlug: 'acme',
    apiKey: 'ek_test',
  })
})

test.each([
  ['APP_ENV', undefined],
  ['APP_ENV', 'preview'],
  ['CMS_BASE_URL', undefined],
  ['CMS_BASE_URL', ''],
  ['CMS_TENANT', ''],
  ['CMS_API_KEY', undefined],
])('%s = %s counts nothing', (name, value) => {
  expect(analyticsConfig({ ...env, [name]: value })).toBeNull()
})
