import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { REGIONS } from "./regions";
import { SiteSpecSchema, parseSpec, type Brief, type SiteSpec } from "./spec";

/**
 * Ask Claude for a SiteSpec via a forced tool call, so the output is
 * structured JSON that we then validate with zod. Retries once with the
 * validation error fed back to the model.
 */
export async function generateSpec(brief: Brief, apiKey: string, slug: string): Promise<SiteSpec> {
  const client = new Anthropic({ apiKey });
  const region = REGIONS[brief.region];
  const locales = brief.locales ?? region.defaultLocales;
  const inputSchema = z.toJSONSchema(SiteSpecSchema) as Anthropic.Tool["input_schema"];

  const system =
    `You design small-business websites for ${region.country}. ${region.promptNotes} ` +
    `Write copy that sounds like the owner, concrete and short. Never invent awards, prices, ` +
    `staff names or statistics. Pick a colour palette with WCAG AA contrast between text and background, ` +
    `and white text readable on primary and accent. Produce copy for exactly these locales: ${locales.join(", ")}.`;

  let feedback = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await client.messages.create({
      model: "claude-sonnet-5-5",
      max_tokens: 4000,
      system,
      tools: [{ name: "submit_site_spec", description: "Submit the finished site spec.", input_schema: inputSchema }],
      tool_choice: { type: "tool", name: "submit_site_spec" },
      messages: [{
        role: "user",
        content:
          `Business: ${brief.businessName}\nRegion: ${brief.region}\nWhatsApp: ${brief.whatsapp}\n` +
          `Email: ${brief.email ?? "none"}\nAddress: ${brief.address ?? "none"}\nSlug: ${slug}\n\n` +
          `Owner's description:\n${brief.description}${feedback}`,
      }],
    });
    const block = res.content.find((b) => b.type === "tool_use");
    try {
      // The slug is assigned (and reserved) by the server. Never trust the model's copy of it.
      const raw = block && block.type === "tool_use" ? (block.input as Record<string, unknown>) : null;
      return parseSpec(raw ? { ...raw, slug } : null);
    } catch (e) {
      feedback = `\n\nYour previous output failed validation: ${(e as Error).message}. Fix it.`;
    }
  }
  throw new Error("Model failed to produce a valid site spec after 2 attempts");
}
