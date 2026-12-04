/*
 * The drawing of the closing band. It is decoration, not data, so it is hidden from assistive
 * technology. Colors come from the chart tokens through the `art-*` classes in `globals.css`, so
 * the drawing follows the theme. Free of server code: the editor registry renders it too.
 */

/** [class, opacity, path] of the ridges along the bottom of the closing band. */
const RIDGES: readonly (readonly [string, number, string])[] = [
  ['art-loss', 0.6, 'M0 120L120 70L220 90L330 40L430 120Z'],
  ['art-gain', 0.5, 'M300 120C360 80 400 52 450 52C510 52 520 78 590 82C650 86 680 100 700 120Z'],
  ['art-soft', 0.5, 'M560 120L680 50L760 80L860 30L960 120Z'],
  ['art-warn', 0.6, 'M860 120L980 70L1060 86L1160 44L1280 120Z'],
]

/** The drawing along the bottom edge of the closing band. */
export function CtaArt() {
  return (
    <svg
      className="cta-art"
      viewBox="0 0 1280 120"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      focusable="false"
    >
      {RIDGES.map(([tone, opacity, d]) => (
        <path key={d} className={tone} fillOpacity={opacity} d={d} />
      ))}
    </svg>
  )
}
