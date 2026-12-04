import type { NavigationGroup, NavigationItem } from './types'

export interface AdjacentPages {
  previous?: NavigationItem
  next?: NavigationItem
}

/**
 * The pages before and after `slug` in the order of the sidebar, across groups. Pages that do not
 * exist yet are skipped; a slug outside the navigation has no neighbours.
 */
export function adjacentPages(groups: readonly NavigationGroup[], slug: string): AdjacentPages {
  const pages = groups.flatMap((group) => group.items).filter((item) => item.available)
  const index = pages.findIndex((item) => item.slug === slug)
  if (index < 0) return {}
  const previous = pages[index - 1]
  const next = pages[index + 1]
  return { ...(previous ? { previous } : {}), ...(next ? { next } : {}) }
}
