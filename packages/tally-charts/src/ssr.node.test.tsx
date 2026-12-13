// @vitest-environment node
import { version } from 'react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import {
  CrewHours,
  CrewQuarters,
  DrillColumn,
  EstimateVsActual,
  InstallsStrip,
  JobMargins,
  JobsHistogram,
  LastTwelveWeeks,
  LeadFunnel,
  LeadFunnelBySource,
  LeakHeatmap,
  LeakWaffle,
  LumberPrices,
  MarginOutlook,
  MonthlyCost,
  OperatingTargets,
  ProfitBridge,
  RemodelSchedule,
  RevenueByLine,
  RevenueTreemap,
  SmallPieces,
  UnderTarget,
  UsageRunway,
} from '../test/fixtures'
import { treemapLayout } from './core/treemap'
import { Chart } from './react/Chart'
import { RunwayChart } from './react/charts/RunwayChart'
import { Sparkline } from './react/ui/Sparkline'

describe('server rendering', () => {
  it('renders the 0.3 charts without a DOM, deterministically', () => {
    for (const Example of [UnderTarget, ProfitBridge]) {
      const html = renderToString(<Example />)
      expect(html).toBe(renderToString(<Example />))
      expect(html).not.toContain('NaN')
    }
    const waterfall = renderToString(<UnderTarget />)
    expect(waterfall).toContain('−1.6 pts · $7.7K')
    expect(waterfall.match(/data-ch-part="connector"/g)).toHaveLength(6)
    const bridge = renderToString(<ProfitBridge />)
    expect(bridge).toContain('−$260 discount')
    expect(bridge).toContain('data-ch-part="column-highlight"')
    expect(bridge).toContain('data-ch-part="area"')
    // The callout lives in the HTML overlay, which only exists after mount.
    expect(bridge).not.toContain('data-ch-part="callout"')
  })

  it('renders without a DOM', async () => {
    expect(typeof document).toBe('undefined')
    const html = renderToString(<LastTwelveWeeks />)
    expect(html).toContain('<svg')
    expect(html.match(/data-ch-part="bar"/g)).toHaveLength(12)
    expect(html).toContain('<pattern')
    expect(html).toContain('Target 38%')
    expect(html).toContain('width="640"')
    // The hydration test hydrates this exact node-rendered markup. The file is React 19 output:
    // React 18 formats useId values differently (`R0` instead of `_R_0_`), and nothing else, so
    // the CI React 18 leg skips only this comparison.
    if (version.startsWith('19')) {
      await expect(html).toMatchFileSnapshot('./__snapshots__/last-twelve-weeks.ssr.html')
    }
  })

  it('is deterministic', () => {
    expect(renderToString(<LastTwelveWeeks />)).toBe(renderToString(<LastTwelveWeeks />))
  })

  it('reserves the height with CSS aspect-ratio while measuring', () => {
    const html = renderToString(
      <Chart title="Test chart" aspectRatio={2}>
        {null}
      </Chart>,
    )
    const figure = html.match(/<figure[^>]*>/)?.[0] ?? ''
    expect(figure).toContain('aspect-ratio:2')
    // The 640px-wide server svg must not give the box an automatic min-height in narrow containers.
    expect(figure).toContain('min-height:0')
    expect(figure).not.toContain('overflow')
    expect(figure).not.toMatch(/[";]height:/)
  })

  it('keeps a fixed height for a fixed width', () => {
    const html = renderToString(
      <Chart title="Test chart" width={400} aspectRatio={2}>
        {null}
      </Chart>,
    )
    expect(html.match(/<figure[^>]*>/)?.[0]).toContain('height:200px')
  })

  it('renders the 0.2 charts and pieces without a DOM, deterministically', () => {
    for (const Example of [EstimateVsActual, DrillColumn, SmallPieces]) {
      const html = renderToString(<Example />)
      expect(html).toBe(renderToString(<Example />))
      expect(html).not.toContain('NaN')
    }
    const comparison = renderToString(<EstimateVsActual />)
    expect(comparison).toContain('$640 → $1,060')
    expect(comparison).toContain('+$420')
    expect(comparison.match(/data-ch-part="bar"/g)).toHaveLength(8)
    expect(renderToString(<DrillColumn />)).toContain('data-ch-part="row-highlight"')
    expect(renderToString(<SmallPieces />)).toContain('role="meter"')
    expect(renderToString(<SmallPieces />)).toContain('data-ch-part="share-segment"')
    expect(renderToString(<SmallPieces />)).toContain('aria-valuetext="4.1, Poor"')
  })

  it('renders the 0.4 dot charts without a DOM, deterministically', () => {
    for (const Example of [JobsHistogram, InstallsStrip, LeakWaffle]) {
      const html = renderToString(<Example />)
      expect(html).toBe(renderToString(<Example />))
      expect(html).not.toContain('NaN')
      // Pinned callouts live in the overlay, which only exists after mount.
      expect(html).not.toContain('data-ch-part="callout"')
    }
    expect(renderToString(<JobsHistogram />).match(/data-ch-part="dot"/g)).toHaveLength(10)
    const strip = renderToString(<InstallsStrip />)
    expect(strip.match(/data-ch-part="dot"/g)).toHaveLength(10)
    expect(strip).toContain('6.1 h')
    expect(strip).toContain('8.2 h')
    const waffle = renderToString(<LeakWaffle />)
    // 9800 → 5, 10200 → 5, 10100 → 5, 23400 → 12 dots at $2K each.
    expect(waffle.match(/data-ch-part="dot"/g)).toHaveLength(27)
    expect(waffle).toContain('September')
  })

  it('renders the 0.5 charts without a DOM, deterministically', () => {
    for (const Example of [MarginOutlook, LeakHeatmap]) {
      const html = renderToString(<Example />)
      expect(html).toBe(renderToString(<Example />))
      expect(html).not.toContain('NaN')
    }
    const lines = renderToString(<MarginOutlook />)
    expect(lines.match(/data-ch-part="line-group"/g)).toHaveLength(3)
    expect(lines).toContain('data-ch-part="band"')
    expect(lines).toContain('data-ch-part="region"')
    expect(lines).toContain('Target 38%')
    // The tooltip lives in the overlay, which only exists after mount.
    expect(lines).not.toContain('data-ch-part="tooltip"')
    const heatmap = renderToString(<LeakHeatmap />)
    expect(heatmap).toContain('role="grid"')
    expect(heatmap.match(/data-ch-part="heatmap-cell"/g)).toHaveLength(6)
    expect(heatmap).toContain('$14.8K')
    expect(heatmap).toContain('$13K and up')
  })

  it('renders the Treemap without a DOM, deterministically, laid out at initialWidth', () => {
    const html = renderToString(<RevenueTreemap />)
    expect(html).toBe(renderToString(<RevenueTreemap />))
    expect(html).not.toContain('NaN')
    expect(html).toContain('role="listbox"')
    expect(html.match(/role="group"/g)).toHaveLength(4)
    expect(html.match(/role="option"/g)).toHaveLength(13)
    // No tooltip before anything is active.
    expect(html).not.toContain('treemap-tooltip')
    const px = (n: number) => `${Math.round(n * 100) / 100}px`
    const styles = [...html.matchAll(/data-ch-part="treemap-tile"[^>]*style="([^"]*)"/g)].map(
      (m) => m[1],
    )
    const layout = treemapLayout(
      [
        [412, 286, 148, 96],
        [188, 142, 96, 54],
        [164, 82, 48],
        [86, 38],
      ],
      640,
      480,
      true,
    )
    expect(styles).toEqual(
      layout
        .flatMap((g) => g.tiles)
        .map((r) => `left:${px(r.x)};top:${px(r.y)};width:${px(r.width)};height:${px(r.height)}`),
    )
  })

  it('renders the GroupedBarChart without a DOM, deterministically', () => {
    const html = renderToString(<CrewQuarters />)
    expect(html).toBe(renderToString(<CrewQuarters />))
    expect(html).not.toContain('NaN')
    // 4 quarters × 3 crews, the forecast quarter hatched across its group.
    expect(html.match(/data-ch-part="bar"/g)).toHaveLength(12)
    expect(html.match(/data-ch-fill="hatch"/g)).toHaveLength(3)
    expect(html.match(/data-ch-part="bar-hit"/g)).toHaveLength(12)
    expect(html).toContain('<pattern')
    expect(html).toContain('data-ch-part="target"')
    expect(html).toContain('data-ch-part="data-table"')
  })

  it('renders the StackedBarChart without a DOM, deterministically', () => {
    const html = renderToString(<MonthlyCost />)
    expect(html).toBe(renderToString(<MonthlyCost />))
    expect(html).not.toContain('NaN')
    // 6 months × 3 series, Apr and Jun split at the target: 20 pieces, 18 segments.
    expect(html.match(/data-ch-part="bar"/g)).toHaveLength(20)
    expect(html.match(/<rect[^>]*data-ch-part="bar"[^>]*data-ch-tone="loss"/g)).toHaveLength(2)
    expect(html.match(/data-ch-part="bar-hit"/g)).toHaveLength(18)
    expect(html).toContain('data-ch-part="target"')
    expect(html).toContain('data-ch-part="data-table"')
  })

  it('renders the StackedAreaChart without a DOM, deterministically', () => {
    const html = renderToString(<CrewHours />)
    expect(html).toBe(renderToString(<CrewHours />))
    expect(html).not.toContain('NaN')
    // 3 series, solid up to W9 and hatched from it.
    expect(html.match(/data-ch-part="area-layer"/g)).toHaveLength(6)
    expect(html.match(/data-ch-part="area-layer"[^>]*data-ch-fill="solid"/g)).toHaveLength(3)
    expect(html.match(/data-ch-part="area-layer"[^>]*data-ch-fill="hatch"/g)).toHaveLength(3)
    expect(html.match(/data-ch-part="end-label"/g)).toHaveLength(3)
    expect(html).toContain('data-ch-part="forecast-rule"')
    expect(html).toContain('data-ch-part="data-table"')
  })

  it('renders the ScatterChart without a DOM, deterministically', () => {
    const html = renderToString(<JobMargins />)
    expect(html).toBe(renderToString(<JobMargins />))
    expect(html).not.toContain('NaN')
    expect(html.match(/data-ch-part="bubble"/g)).toHaveLength(16)
    expect(html).toContain('data-ch-part="data-table"')
  })

  it('renders the FunnelChart without a DOM, deterministically', () => {
    const html = renderToString(<LeadFunnel />)
    expect(html).toBe(renderToString(<LeadFunnel />))
    expect(html).not.toContain('NaN')
    expect(html.match(/data-ch-part="funnel-area"/g)).toHaveLength(1)
    expect(html.match(/data-ch-part="funnel-hit"/g)).toHaveLength(5)
    expect(html).toContain('data-ch-part="data-table"')
    const split = renderToString(<LeadFunnelBySource />)
    expect(split).toBe(renderToString(<LeadFunnelBySource />))
    expect(split).not.toContain('NaN')
    expect(split.match(/data-ch-part="funnel-area"/g)).toHaveLength(4)
  })

  it('renders the DonutChart without a DOM, deterministically', () => {
    const html = renderToString(<RevenueByLine />)
    expect(html).toBe(renderToString(<RevenueByLine />))
    expect(html).not.toContain('NaN')
    expect(html.match(/data-ch-part="donut-slice"/g)).toHaveLength(5)
    expect(html.match(/data-ch-part="donut-row"/g)).toHaveLength(5)
    expect(html.match(/data-ch-part="donut-hit"/g)).toHaveLength(5)
    expect(html).toContain('data-ch-layout="right"')
    expect(html).toContain('>$1.84M</text>')
    expect(html).toContain('total revenue')
    expect(html).toContain('data-ch-part="data-table"')
  })

  it('renders the GanttChart without a DOM, deterministically, with its key and now line', () => {
    const html = renderToString(<RemodelSchedule />)
    expect(html).toBe(renderToString(<RemodelSchedule />))
    expect(html).not.toContain('NaN')
    expect(html.match(/data-ch-part="gantt-row"/g)).toHaveLength(13)
    expect(html.match(/data-ch-part="gantt-hit"/g)).toHaveLength(13)
    expect(html.match(/data-ch-part="gantt-key-item"/g)).toHaveLength(5)
    expect(html).toContain('data-ch-part="gantt-now"')
    expect(html).toContain('Today · Mar 27')
    expect(html.match(/data-ch-part="gantt-value"/g)).toHaveLength(13)
    expect(html).toContain('data-ch-part="data-table"')
  })

  it('renders the BulletChart without a DOM, deterministically, with its key at initialWidth', () => {
    const html = renderToString(<OperatingTargets />)
    expect(html).toBe(renderToString(<OperatingTargets />))
    expect(html).not.toContain('NaN')
    // 640 px: columns, 4 rows of 60 and one key line (8 + 24).
    expect(html).toContain('data-ch-layout="columns"')
    expect(html).toContain('height="272"')
    expect(html.match(/data-ch-part="bullet-band"/g)).toHaveLength(12)
    expect(html.match(/data-ch-part="bar"/g)).toHaveLength(4)
    expect(html.match(/data-ch-part="bar-hit"/g)).toHaveLength(4)
    expect(html.match(/data-ch-part="bullet-forecast"/g)).toHaveLength(1)
    expect(html.match(/data-ch-part="bullet-target"/g)).toHaveLength(4)
    expect(html.match(/data-ch-part="bullet-key-item"/g)).toHaveLength(5)
    expect(html).toContain('>+4 pts</text>')
    expect(html).toContain('data-ch-part="data-table"')
    // The tooltip lives in the overlay, which only exists after mount.
    expect(html).not.toContain('data-ch-part="tooltip"')
    // Stacked at a narrow initial width.
    const narrow = renderToString(<OperatingTargets initialWidth={320} />)
    expect(narrow).toContain('data-ch-layout="stacked"')
    expect(narrow).not.toContain('NaN')
  })

  it('renders the CandlestickChart without a DOM, deterministically', () => {
    const html = renderToString(<LumberPrices />)
    expect(html).toBe(renderToString(<LumberPrices />))
    expect(html).not.toContain('NaN')
    // 24 days, 15 up and 9 down, each with a volume bar and a hit area.
    expect(html.match(/data-ch-part="candle"/g)).toHaveLength(24)
    expect(html.match(/data-ch-part="candle"[^>]*data-ch-direction="up"/g)).toHaveLength(15)
    expect(html.match(/data-ch-part="candle-volume"/g)).toHaveLength(24)
    expect(html.match(/data-ch-part="bar-hit"/g)).toHaveLength(24)
    // The last close on its tag, the first day on the axis in UTC.
    expect(html).toContain('>$576</text>')
    expect(html).toContain('>Oct 19</text>')
    expect(html).toContain('data-ch-part="data-table"')
    expect(html).not.toContain('data-ch-part="tooltip"')
  })

  it('renders the runway without a DOM, with its strips drawn at the initial width', () => {
    const html = renderToString(<UsageRunway />)
    expect(html).toBe(renderToString(<UsageRunway />))
    expect(html).not.toContain('NaN')
    expect(html.match(/data-ch-part="runway-strip"/g)).toHaveLength(3)
    expect(html).toContain('data-ch-state="locked"')
    expect(html).toContain('Runs out Fri')
  })

  it('renders the runway in columns with the default initial width', () => {
    const html = renderToString(
      <RunwayChart
        title="Usage runway"
        rows={[{ id: 'a', label: 'A', projection: [{ at: '2026-10-15T02:00:00Z', used: 0.4 }] }]}
        domain={['2026-10-15T00:00:00Z', '2026-10-22T00:00:00Z']}
        now="2026-10-15T02:00:00Z"
      />,
    )
    expect(html).toContain('data-ch-layout="columns"')
    expect(html).toContain('data-ch-part="data-table"')
  })

  it('renders a Sparkline without a DOM, deterministically and without effect warnings', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const el = (
      <Sparkline values={[3, 5, null, 8, 6]} label="Clicks" area endpoint target={4} height={32} />
    )
    const html = renderToString(el)
    expect(html).toBe(renderToString(el))
    expect(html).not.toContain('NaN')
    expect(html).toContain('data-ch-part="sparkline-endpoint"')
    expect(html).not.toContain('<circle')
    expect(warn).not.toHaveBeenCalled()
    expect(error).not.toHaveBeenCalled()
    warn.mockRestore()
    error.mockRestore()
  })
})
