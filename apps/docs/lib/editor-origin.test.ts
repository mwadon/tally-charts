import { afterEach, expect, test, vi } from 'vitest'
import { editorOrigins, parseEditorOrigins } from './editor-origin'

afterEach(() => vi.unstubAllEnvs())

test('unset or empty is no origin', () => {
  expect(parseEditorOrigins(undefined)).toEqual([])
  expect(parseEditorOrigins('')).toEqual([])
  expect(parseEditorOrigins(' , ')).toEqual([])
})

test('one origin or a comma-separated list, normalized to scheme://host[:port]', () => {
  expect(parseEditorOrigins('https://cms.example.com')).toEqual(['https://cms.example.com'])
  expect(parseEditorOrigins(' https://cms.example.com/ , http://localhost:4000/admin ')).toEqual([
    'https://cms.example.com',
    'http://localhost:4000',
  ])
  expect(parseEditorOrigins('https://CMS.example.com:443,https://cms.example.com')).toEqual([
    'https://cms.example.com',
  ])
})

test('anything that is not an http(s) origin is dropped, so it can never reach the CSP', () => {
  expect(
    parseEditorOrigins("*, https://*.example.com, 'none', javascript:alert(1), data:x, cms; x"),
  ).toEqual([])
})

test('editorOrigins reads NEXT_PUBLIC_CMS_EDITOR_ORIGIN', () => {
  vi.stubEnv('NEXT_PUBLIC_CMS_EDITOR_ORIGIN', 'https://cms.example.com')
  expect(editorOrigins()).toEqual(['https://cms.example.com'])
  vi.stubEnv('NEXT_PUBLIC_CMS_EDITOR_ORIGIN', '')
  expect(editorOrigins()).toEqual([])
})

test('the origin of CMS_BASE_URL is an editor origin: the glokki admin lives next to its API', () => {
  expect(editorOrigins({ CMS_BASE_URL: 'https://app.glokki.example/api/' })).toEqual([
    'https://app.glokki.example',
  ])
})

test('CMS_BASE_URL first, then the extra origins, without duplicates', () => {
  expect(
    editorOrigins({
      CMS_BASE_URL: 'https://app.glokki.example',
      NEXT_PUBLIC_CMS_EDITOR_ORIGIN: 'http://localhost:3000, https://app.glokki.example',
    }),
  ).toEqual(['https://app.glokki.example', 'http://localhost:3000'])
})

test('a CMS_BASE_URL that is not an http(s) URL adds nothing', () => {
  expect(editorOrigins({ CMS_BASE_URL: "*; script-src 'none'" })).toEqual([])
  expect(editorOrigins({})).toEqual([])
})
