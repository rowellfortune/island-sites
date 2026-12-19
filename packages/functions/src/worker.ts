import type { SQSEvent } from "aws-lambda";
import { Resource } from "sst";
import { generateSpec } from "@island-sites/core/generate";
import { getSite, putSite, releaseSlug } from "@island-sites/core/db";

/**
 * SQS worker. Each message is a site id in status "generating".
 * On success the record becomes a draft; on failure it stores the error
 * so the admin UI can show it. We do not rethrow, so SQS will not retry a paid AI call.
 */
export const handler = async (event: SQSEvent): Promise<void> => {
  for (const msg of event.Records) {
    const { id } = JSON.parse(msg.body) as { id: string };
    const site = await getSite(id);
    if (!site || site.status !== "generating") continue; // already handled
    try {
      const spec = await generateSpec(site.brief, Resource.AnthropicKey.value, site.slug);
      await putSite({ ...site, spec, status: "draft", error: undefined });
    } catch (err) {
      console.error(err);
      await releaseSlug(site.slug, site.id); // a failed site must not hold a slug forever
      await putSite({ ...site, status: "failed", error: (err as Error).message.slice(0, 300) });
    }
  }
};
