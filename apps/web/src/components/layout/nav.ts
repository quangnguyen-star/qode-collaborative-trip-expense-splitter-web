// The nav link for the current page: the longest href that is the page or one of its
// parents ("/" only matches itself). Only one link is ever highlighted, even when one
// link's path contains another's.
export function activeHref(pathname: string, hrefs: string[]): string | undefined {
  const matches = hrefs.filter((h) =>
    h === "/" ? pathname === "/" : pathname === h || pathname.startsWith(`${h}/`),
  );
  return matches.sort((a, b) => b.length - a.length)[0];
}
