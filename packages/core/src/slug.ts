/**
 * Slugs become the S3 prefix AND the subdomain (acme.sites.example.com), so a slug like
 * "www" or "api" would shadow real hostnames. Keep these out of the pool.
 */
export const RESERVED_SLUGS = new Set([
  "www", "admin", "api", "app", "mail", "smtp", "ftp", "cdn", "static", "assets",
  "dev", "staging", "prod", "production", "test", "demo", "sites", "site", "login", "auth",
]);

/**
 * Turn a business name into a slug that satisfies SiteSpec's regex (3-40 chars, [a-z0-9-],
 * no leading/trailing hyphen). Capped at 34 chars so a "-NNN" collision suffix still fits.
 */
export function slugify(name: string): string {
  let s = name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // strip accents: Café -> cafe
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 34)
    .replace(/-+$/, ""); // slice can leave a trailing hyphen
  if (s.length < 3) s = s ? `${s}-site` : "site"; // "AB" or a name with no latin letters
  if (RESERVED_SLUGS.has(s)) s = `${s}-biz`;
  return s;
}

/**
 * Yield slug candidates in order: base, base-2 ... base-20, then random suffixes forever.
 * The caller stops at the first one it manages to reserve.
 */
export function* slugCandidates(base: string): Generator<string> {
  yield base;
  for (let n = 2; n <= 20; n++) yield `${base}-${n}`;
  while (true) yield `${base}-${Math.random().toString(36).slice(2, 6)}`;
}
