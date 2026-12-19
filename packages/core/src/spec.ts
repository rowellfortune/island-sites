import { z } from "zod";

/** Strict hex colour so the renderer can drop it straight into CSS safely. */
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
/** Slug becomes the S3 prefix and subdomain, so keep it tight. */
const slug = z.string().regex(/^[a-z0-9](?:[a-z0-9-]{1,38})[a-z0-9]$/);

/** All human-readable copy for one language. */
export const CopySchema = z.object({
  tagline: z.string().max(90),
  heroHeading: z.string().max(80),
  heroSub: z.string().max(220),
  ctaLabel: z.string().max(30),
  aboutHeading: z.string().max(60),
  aboutBody: z.string().max(900),
  servicesHeading: z.string().max(60),
  services: z.array(z.object({ title: z.string().max(60), body: z.string().max(240) })).min(2).max(8),
  contactHeading: z.string().max(60),
  contactBody: z.string().max(240),
  metaTitle: z.string().max(65),
  metaDescription: z.string().max(160),
});
export type Copy = z.infer<typeof CopySchema>;

/** The whole site as data. The AI fills this in; the renderer turns it into HTML. */
export const SiteSpecSchema = z.object({
  slug,
  businessName: z.string().min(1).max(80),
  region: z.enum(["GY", "SR"]),
  locales: z.array(z.enum(["en", "nl"])).min(1),
  theme: z.object({
    primary: hex,
    accent: hex,
    background: hex,
    text: hex,
    headingFont: z.enum(["system", "serif"]),
  }),
  contact: z.object({
    /** Local number as the owner would write it. Normalised at render time. */
    whatsapp: z.string().max(30),
    email: z.string().email().optional(),
    address: z.string().max(160).optional(),
  }),
  /** Copy keyed by locale. Every locale in `locales` must be present. */
  copy: z.record(z.enum(["en", "nl"]), CopySchema),
});
export type SiteSpec = z.infer<typeof SiteSpecSchema>;

/**
 * Validate a spec and check that every declared locale has copy.
 * Throws a readable Error instead of returning half-valid data.
 */
export function parseSpec(input: unknown): SiteSpec {
  const spec = SiteSpecSchema.parse(input);
  for (const l of spec.locales) {
    if (!spec.copy[l]) throw new Error(`Missing copy for locale "${l}"`);
  }
  return spec;
}

/** What a TCS team member types into the builder. */
export const BriefSchema = z.object({
  businessName: z.string().min(1).max(80),
  region: z.enum(["GY", "SR"]),
  description: z.string().min(20).max(2000),
  whatsapp: z.string().min(6).max(30),
  email: z.string().email().optional(),
  address: z.string().max(160).optional(),
  locales: z.array(z.enum(["en", "nl"])).min(1).optional(),
});
export type Brief = z.infer<typeof BriefSchema>;

/** A stored site. `spec` is absent until the worker finishes generating. */
export interface SiteRecord {
  id: string;
  /** Reserved at creation. Unique across all sites. Never changes. */
  slug: string;
  brief: Brief;
  spec?: SiteSpec;
  status: "generating" | "draft" | "published" | "failed";
  error?: string;
  createdAt: string;
  publishedAt?: string;
  createdBy: string;
}
