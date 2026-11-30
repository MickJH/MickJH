/** Pure helpers for the GitHub contribution calendar. No I/O, so they are easy to test. */

export type ContributionLevel = 0 | 1 | 2 | 3 | 4;

export type ContributionDay = {
  date: string;
  count: number;
  level: ContributionLevel;
};

export type Contributions = {
  total: number;
  weekCount: number;
  /** Empty cells before the first day, so each column starts on Sunday like on GitHub. */
  leadingBlanks: number;
  days: ContributionDay[];
  /** ISO timestamp of the build that fetched the data. */
  fetchedAt: string;
};

/** Clamps GitHub's `data-level` attribute to a 0–4 shade. Unknown values count as "no activity". */
export function toLevel(level: string): ContributionLevel {
  const n = Number(level);
  return Number.isInteger(n) && n >= 0 && n <= 4 ? (n as ContributionLevel) : 0;
}

/** Day of the week (0 = Sunday) of a `YYYY-MM-DD` date, independent of the build machine's time zone. */
export function weekdayOf(isoDate: string): number {
  return new Date(`${isoDate}T00:00:00Z`).getUTCDay();
}

function attr(tag: string, name: string): string | undefined {
  return new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];
}

/**
 * Parses the public calendar at `github.com/users/<login>/contributions`.
 * That page is what the profile shows, so it includes private contributions as
 * plain counts when the user enabled that. Returns `null` when the markup is not
 * recognised, so a GitHub redesign hides the section instead of showing nonsense.
 */
export function parseContributionsHtml(
  html: string,
  fetchedAt: string,
): Contributions | null {
  // Each day cell has a tooltip like "6 contributions on November 22nd."
  const counts = new Map<string, number>();
  for (const match of html.matchAll(/<tool-tip\b([^>]*)>([^<]*)</g)) {
    const id = attr(match[1] ?? "", "for");
    if (!id) continue;
    const count = /^\s*(\d[\d,]*)\s+contributions?\b/.exec(match[2] ?? "");
    counts.set(id, count ? Number((count[1] ?? "0").replace(/,/g, "")) : 0);
  }

  const days: ContributionDay[] = [];
  for (const match of html.matchAll(
    /<td\b[^>]*ContributionCalendar-day[^>]*>/g,
  )) {
    const tag = match[0];
    const date = attr(tag, "data-date");
    const id = attr(tag, "id");
    if (!date || !id || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    days.push({
      date,
      count: counts.get(id) ?? 0,
      level: toLevel(attr(tag, "data-level") ?? "0"),
    });
  }

  // The page lists the days row by row (all Sundays first), so sort them by date.
  days.sort((a, b) => a.date.localeCompare(b.date));
  const first = days[0];
  if (!first) return null;
  const leadingBlanks = weekdayOf(first.date);

  return {
    total: days.reduce((sum, day) => sum + day.count, 0),
    weekCount: Math.ceil((leadingBlanks + days.length) / 7),
    leadingBlanks,
    days,
    fetchedAt,
  };
}
