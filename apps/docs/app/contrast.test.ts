import { readFileSync } from 'node:fs'
import path from 'node:path'
import { expect, test } from 'vitest'

const css = readFileSync(
  path.join(import.meta.dirname, '../../../packages/tally-charts/src/theme/theme.css'),
  'utf8',
)

/** Hex token values declared in the first block that starts with `selector`. */
function tokens(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`)
  if (start < 0) throw new Error(`no block for ${selector}`)
  const block = css.slice(start, css.indexOf('}', start))
  const out: Record<string, string> = {}
  for (const m of block.matchAll(/--ch-([a-z-]+):\s*(#[0-9a-f]{6})\s*;/gi))
    out[m[1] as string] = m[2] as string
  return out
}

const channel = (hex: string, i: number) => {
  const v = Number.parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
}
const luminance = (hex: string) =>
  0.2126 * channel(hex, 0) + 0.7152 * channel(hex, 1) + 0.0722 * channel(hex, 2)
function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}

const themes = {
  light: tokens('[data-ch-theme="light"]'),
  dark: tokens('[data-ch-theme="dark"]'),
}

// The page's backgrounds are --ch-surface (page) and --ch-tooltip-bg (raised cards, code blocks).
const backgrounds = ['surface', 'tooltip-bg'] as const

for (const [theme, t] of Object.entries(themes)) {
  for (const bg of backgrounds) {
    for (const fg of ['ink', 'ink-muted'] as const) {
      test(`${fg} on ${bg} is at least 4.5:1 (${theme})`, () => {
        expect(contrast(t[fg] as string, t[bg] as string)).toBeGreaterThanOrEqual(4.5)
      })
    }
    // The focus ring and control borders (ink-muted) are non-text UI: 3:1.
    test(`the focus ring (accent) on ${bg} is at least 3:1 (${theme})`, () => {
      expect(contrast(t.accent as string, t[bg] as string)).toBeGreaterThanOrEqual(3)
    })
    test(`control borders (ink-muted) on ${bg} are at least 3:1 (${theme})`, () => {
      expect(contrast(t['ink-muted'] as string, t[bg] as string)).toBeGreaterThanOrEqual(3)
    })
  }
}

// The primary button is the accent with the page background as its text color.
for (const [theme, t] of Object.entries(themes)) {
  test(`the primary button (surface text on accent) is at least 4.5:1 (${theme})`, () => {
    expect(contrast(t.surface as string, t.accent as string)).toBeGreaterThanOrEqual(4.5)
  })
}

/** `color-mix(in srgb, a pct%, b)` for two hex colors. */
function mix(a: string, pct: number, b: string) {
  const out = [0, 1, 2].map((i) => {
    const av = Number.parseInt(a.slice(1 + i * 2, 3 + i * 2), 16)
    const bv = Number.parseInt(b.slice(1 + i * 2, 3 + i * 2), 16)
    return Math.round((av * pct) / 100 + (bv * (100 - pct)) / 100)
  })
  return `#${out.map((v) => v.toString(16).padStart(2, '0')).join('')}`
}

// Toned text on the raised card: callout labels (globals.css, .callout-label at 65%).
const tonedText = [
  ['callout label (info)', 'accent', 65],
  ['callout label (warning)', 'warn', 65],
  ['callout label (tip)', 'gain', 65],
] as const

for (const [theme, t] of Object.entries(themes)) {
  for (const [name, token, pct] of tonedText) {
    test(`${name} (${token} ${pct}% with ink) on tooltip-bg is at least 4.5:1 (${theme})`, () => {
      const fg = mix(t[token] as string, pct, t.ink as string)
      expect(contrast(fg, t['tooltip-bg'] as string)).toBeGreaterThanOrEqual(4.5)
    })
  }
}

// The soft band (--docs-tint): the surface with 18% (light) or 12% (dark) of the soft accent.
// Text and muted text of the page stand on it in the hero, the doc head and table heads.
const tintShare = { light: 18, dark: 12 } as const
const textShare = { light: 55, dark: 12 } as const
const mutedShare = { light: 30, dark: 12 } as const

for (const [theme, t] of Object.entries(themes) as [
  keyof typeof themes,
  Record<string, string>,
][]) {
  const tint = mix(t['accent-soft'] as string, tintShare[theme], t.surface as string)
  const text = mix(t.accent as string, textShare[theme], t.ink as string)
  const muted = mix(t.accent as string, mutedShare[theme], t['ink-muted'] as string)

  test(`text on the tint is at least 4.5:1 (${theme})`, () => {
    expect(contrast(text, tint)).toBeGreaterThanOrEqual(4.5)
  })
  test(`muted text on the tint is at least 4.5:1 (${theme})`, () => {
    expect(contrast(muted, tint)).toBeGreaterThanOrEqual(4.5)
  })
  test(`the accent (outlines, icons, selected pills) on the tint is at least 3:1 (${theme})`, () => {
    expect(contrast(t.accent as string, tint)).toBeGreaterThanOrEqual(3)
  })

  // The code panel (--docs-code-bg): the text color in light, the surface darkened with 35%
  // black in dark. Its text (--docs-code-text) is the surface in light and the text color in dark.
  const codeBg = theme === 'light' ? text : mix(t.surface as string, 65, '#000000')
  const codeText = theme === 'light' ? (t.surface as string) : text
  // --shiki-token-*: [name, token, share in light (with the surface), share in dark (with ink)].
  const syntax = [
    ['code keyword', theme === 'light' ? 'accent-soft' : 'accent', 80, 70],
    ['code string', 'gain', 45, 60],
    ['code number', 'warn', 45, 65],
    ['code tag', 'loss', 45, 65],
  ] as const

  test(`code text on the code panel is at least 4.5:1 (${theme})`, () => {
    expect(contrast(codeText, codeBg)).toBeGreaterThanOrEqual(4.5)
  })
  test(`muted code text (72% with the panel) is at least 4.5:1 (${theme})`, () => {
    expect(contrast(mix(codeText, 72, codeBg), codeBg)).toBeGreaterThanOrEqual(4.5)
  })
  test(`the copy button border (45% with the panel) is at least 3:1 (${theme})`, () => {
    expect(contrast(mix(codeText, 45, codeBg), codeBg)).toBeGreaterThanOrEqual(3)
  })
  for (const [name, token, lightPct, darkPct] of syntax) {
    test(`${name} on the code panel is at least 4.5:1 (${theme})`, () => {
      const fg =
        theme === 'light'
          ? mix(t[token] as string, lightPct, t.surface as string)
          : mix(t[token] as string, darkPct, t.ink as string)
      expect(contrast(fg, codeBg)).toBeGreaterThanOrEqual(4.5)
    })
  }
}
