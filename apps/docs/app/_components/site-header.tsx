import { SITE } from '../_content/navigation'
import { Mark } from './mark'
import { MenuButton } from './nav-state'
import { ThemeSwitch } from './theme-switch'

interface SiteHeaderProps {
  /** Docs pages: the menu button instead of the Docs link. */
  withMenu?: boolean
  /** The home page: links to its Charts and Dashboards sections (hidden on narrow screens). */
  home?: boolean
}

/**
 * Mark and wordmark, links, the theme switch and, on docs pages, the menu button. The home page
 * lists its sections first, ends with a "Get started" button (from 900 px) and leaves GitHub and
 * npm to its footer; the other pages have no footer, so their header keeps the two links and the
 * hatched rule.
 */
export function SiteHeader({ withMenu = false, home = false }: SiteHeaderProps) {
  return (
    <header className={home ? 'site-header site-header-home' : 'site-header'}>
      <div className="site-header-inner">
        <a className="wordmark" href="/">
          <Mark />
          tally-charts
        </a>
        <a className="version" href="/docs/stability">
          {SITE.version}
        </a>
        <nav className="header-links" aria-label="Site">
          {home ? (
            <>
              <a className="header-anchor" href="#charts">
                Charts
              </a>
              <a className="header-anchor" href="#dashboards">
                Dashboards
              </a>
            </>
          ) : null}
          {withMenu ? null : <a href="/docs/getting-started">Docs</a>}
          {home ? null : (
            <>
              <a className="header-external" href={SITE.github}>
                GitHub
              </a>
              <a className="header-external" href={SITE.npm}>
                npm
              </a>
            </>
          )}
        </nav>
        <ThemeSwitch />
        {home ? (
          <a className="button button-primary header-cta" href="/docs/getting-started">
            Get started
          </a>
        ) : null}
        {withMenu ? <MenuButton /> : null}
      </div>
      {home ? null : <div className="hatch-rule" aria-hidden="true" />}
    </header>
  )
}
