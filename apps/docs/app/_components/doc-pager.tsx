import type { AdjacentPages } from '../../lib/content/adjacent'
import { docHref } from '../_content/doc-href'

const ARROW_LEFT = 'M19 12H5M11 6l-6 6 6 6'
const ARROW_RIGHT = 'M5 12h14M13 6l6 6-6 6'

function PagerIcon({ d }: { d: string }) {
  return (
    <span className="doc-pager-icon" aria-hidden="true">
      <svg
        viewBox="0 0 24 24"
        width="18"
        height="18"
        strokeWidth="2.2"
        aria-hidden="true"
        focusable="false"
      >
        <path d={d} />
      </svg>
    </span>
  )
}

/** Links to the previous and the next page of the sidebar; nothing when there is neither. */
export function DocPager({ previous, next }: AdjacentPages) {
  if (!previous && !next) return null
  return (
    <nav className="doc-pager" aria-label="Previous and next page">
      {previous ? (
        <a className="doc-pager-previous" href={docHref(previous.slug)}>
          <PagerIcon d={ARROW_LEFT} />
          <span>
            <span className="doc-pager-label">Previous</span>{' '}
            <span className="doc-pager-title">{previous.label}</span>
          </span>
        </a>
      ) : null}
      {next ? (
        <a className="doc-pager-next" href={docHref(next.slug)}>
          <span>
            <span className="doc-pager-label">Next</span>{' '}
            <span className="doc-pager-title">{next.label}</span>
          </span>
          <PagerIcon d={ARROW_RIGHT} />
        </a>
      ) : null}
    </nav>
  )
}
