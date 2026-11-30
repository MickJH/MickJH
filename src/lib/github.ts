import "server-only";

import { parseContributionsHtml, type Contributions } from "./contributions";

/**
 * Fetches the contribution calendar for the last year from the public profile
 * page. Runs only at build time (static export) and needs no token: the API only
 * returns contributions the token can see, which leaves out private work repos,
 * while the profile page shows them as counts.
 *
 * Returns `null` when the request or parsing fails: the section is then left out
 * instead of breaking the build or showing made-up data.
 */
export async function getContributions(
  login: string,
): Promise<Contributions | null> {
  try {
    const response = await fetch(
      `https://github.com/users/${encodeURIComponent(login)}/contributions`,
      { headers: { "User-Agent": "portfolio-build" } },
    );

    if (!response.ok) {
      console.warn(`[github] contributions request failed: ${response.status}`);
      return null;
    }

    const data = parseContributionsHtml(
      await response.text(),
      new Date().toISOString(),
    );
    if (!data) console.warn("[github] no calendar found in contributions page");
    return data;
  } catch (error) {
    console.warn("[github] contributions request threw", error);
    return null;
  }
}
