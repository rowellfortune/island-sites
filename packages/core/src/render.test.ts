import { describe, it, expect } from "vitest";
import { renderPage, renderSite, esc } from "./render";
import { parseSpec } from "./spec";
import { toInternationalPhone } from "./regions";

const copy = {
  tagline: "t", heroHeading: "<script>alert(1)</script>", heroSub: "s", ctaLabel: "Chat",
  aboutHeading: "a", aboutBody: "b", servicesHeading: "s",
  services: [{ title: "x", body: "y" }, { title: "z", body: "w" }],
  contactHeading: "c", contactBody: "d", metaTitle: "m", metaDescription: "d",
};
const spec = parseSpec({
  slug: "demo-shop", businessName: "Demo", region: "SR", locales: ["en", "nl"],
  theme: { primary: "#005e61", accent: "#d52318", background: "#faf3e0", text: "#0a1b2a", headingFont: "serif" },
  contact: { whatsapp: "811-2345" }, copy: { en: copy, nl: copy },
});

describe("renderer", () => {
  it("escapes model-written text", () => {
    expect(renderPage(spec, "en")).not.toContain("<script>alert(1)");
    expect(esc("a&b")).toBe("a&amp;b");
  });
  it("builds a wa.me link with the Suriname dial code", () => {
    expect(renderPage(spec, "en")).toContain("wa.me/5978112345");
  });
  it("publishes en at root and nl under /nl/", () => {
    expect(renderSite(spec).map((f) => f.key)).toEqual(["demo-shop/index.html", "demo-shop/nl/index.html"]);
  });
  it("normalises phones", () => {
    expect(toInternationalPhone("592", "0622-1234")).toBe("5926221234");
    expect(toInternationalPhone("592", "+592 622 1234")).toBe("5926221234");
  });
});
