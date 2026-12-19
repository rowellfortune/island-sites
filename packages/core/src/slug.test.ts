import { describe, it, expect, vi, beforeEach } from "vitest";
import { slugify, slugCandidates } from "./slug";
import { SiteSpecSchema } from "./spec";

// In-memory DynamoDB: only the conditional PutCommand behaviour that reserveSlug relies on.
const store = new Set<string>();
vi.mock("sst", () => ({ Resource: { Table: { name: "t" } } }));
vi.mock("@aws-sdk/lib-dynamodb", async () => {
  const { ConditionalCheckFailedException } = await import("@aws-sdk/client-dynamodb");
  return {
    DynamoDBDocumentClient: {
      from: () => ({
        send: async (cmd: { input: { Item?: { pk: string }; Key?: { pk: string } } }) => {
          const pk = cmd.input.Item?.pk ?? cmd.input.Key?.pk ?? "";
          if (cmd.input.Item) {
            if (store.has(pk)) throw new ConditionalCheckFailedException({ message: "taken", $metadata: {} });
            store.add(pk);
          }
          return {};
        },
      }),
    },
    PutCommand: class { constructor(public input: unknown) {} },
    GetCommand: class {}, QueryCommand: class {}, DeleteCommand: class {},
  };
});

describe("slugify", () => {
  it("strips accents and symbols", () => expect(slugify("Café De Zon & Zn.")).toBe("cafe-de-zon-zn"));
  it("always satisfies the SiteSpec slug regex", () => {
    const re = SiteSpecSchema.shape.slug;
    for (const n of ["A", "AB", "日本語", "---", "x".repeat(200), "Ünï  Cödé-", "  spaces  ", "a-"]) {
      expect(re.safeParse(slugify(n)).success, n).toBe(true);
    }
  });
  it("never returns a reserved hostname", () => {
    for (const n of ["www", "Admin", "API", "mail"]) expect(slugify(n)).toMatch(/-biz$/);
  });
  it("leaves room for a collision suffix", () => {
    const base = slugify("x".repeat(200));
    const gen = slugCandidates(base); // infinite generator: take a fixed number, never spread it
    const first = Array.from({ length: 40 }, () => gen.next().value as string);
    expect(first.every((s) => s.length <= 40)).toBe(true);
    expect(first.slice(0, 3)).toEqual([base, `${base}-2`, `${base}-3`]);
  });
});

describe("reserveSlug", () => {
  beforeEach(() => store.clear());

  it("gives the second business with the same name a different slug", async () => {
    const { reserveSlug } = await import("./db");
    expect(await reserveSlug("bakkerij-demo", "a")).toBe("bakkerij-demo");
    expect(await reserveSlug("bakkerij-demo", "b")).toBe("bakkerij-demo-2");
    expect(await reserveSlug("bakkerij-demo", "c")).toBe("bakkerij-demo-3");
  });

  it("never hands the same slug to two concurrent requests", async () => {
    const { reserveSlug } = await import("./db");
    const got = await Promise.all(Array.from({ length: 25 }, (_, i) => reserveSlug("acme", `s${i}`)));
    expect(new Set(got).size).toBe(25); // 25 requests, 25 distinct slugs, past the -20 numeric range too
  });
});
