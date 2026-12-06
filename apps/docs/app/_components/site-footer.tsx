import { SITE_TAGLINE } from '../../lib/metadata'
import { docHref, SITE } from '../_content/navigation'
import { Mark } from './mark'

/** The link columns of the footer. `#charts` is the chart index of the home page. */
const COLUMNS = [
  {
    heading: 'Start',
    links: [
      { label: 'Getting started', href: docHref('getting-started') },
      { label: 'Stability', href: docHref('stability') },
      { label: 'Migration to 1.0', href: docHref('migration-1-0') },
    ],
  },
  {
    heading: 'Guides',
    links: [
      { label: 'Theming', href: docHref('theming') },
      { label: 'Accessibility', href: docHref('accessibility') },
      { label: 'Server Components', href: docHref('server-components') },
      { label: 'Dark mode', href: docHref('dark-mode') },
    ],
  },
  {
    heading: 'Charts',
    links: [
      { label: 'BarChart', href: docHref('bar-chart') },
      { label: 'LineChart', href: docHref('line-chart') },
      { label: 'WaterfallChart', href: docHref('waterfall-chart') },
      { label: 'All charts', href: '#charts' },
    ],
  },
  {
    heading: 'Project',
    links: [
      { label: 'GitHub', href: SITE.github },
      { label: 'npm', href: SITE.npm },
    ],
  },
] as const

/**
 * Footer of the home page: the name with the tagline, four columns of links (each a navigation
 * named by its heading) and, on a rule, the license with the credit of the CMS behind the docs.
 */
export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div className="footer-columns">
          <div className="footer-brand">
            <span className="wordmark">
              <Mark />
              tally-charts
            </span>
            <p>{SITE_TAGLINE}</p>
          </div>
          {COLUMNS.map((column) => {
            const id = `footer-${column.heading.toLowerCase()}`
            return (
              <nav key={column.heading} aria-labelledby={id}>
                <h2 id={id} className="footer-heading">
                  {column.heading}
                </h2>
                <ul>
                  {column.links.map((link) => (
                    <li key={link.label}>
                      <a href={link.href}>{link.label}</a>
                    </li>
                  ))}
                </ul>
              </nav>
            )
          })}
        </div>
        <p className="footer-legal">
          <span>tally-charts · MIT</span>
          <a href="https://glokki.com/">powered by glokki</a>
        </p>
      </div>
    </footer>
  )
}
