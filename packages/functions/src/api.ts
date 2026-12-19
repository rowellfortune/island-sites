import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { SQSClient, SendMessageCommand } from "@aws-sdk/client-sqs";
import { Resource } from "sst";
import { BriefSchema, parseSpec, type SiteRecord } from "@island-sites/core/spec";
import { putSite, getSite, listSites, reserveSlug } from "@island-sites/core/db";
import { renderSite } from "@island-sites/core/render";
import { slugify } from "@island-sites/core/slug";
import { HttpError, restHandler, requireGroup } from "@island-sites/core/http";

const s3 = new S3Client({});
const sqs = new SQSClient({});

/** POST /sites : save the brief, queue generation, return immediately. */
export const generate = restHandler(async (e) => {
  const claims = requireGroup(e, "Admin");
  const brief = BriefSchema.parse(JSON.parse(e.body ?? "{}"));
  const id = crypto.randomUUID();
  const slug = await reserveSlug(slugify(brief.businessName), id); // atomic: no two sites share a slug
  const record: SiteRecord = {
    id,
    slug,
    brief,
    status: "generating",
    createdAt: new Date().toISOString(),
    createdBy: claims.sub as string,
  };
  await putSite(record);
  await sqs.send(new SendMessageCommand({
    QueueUrl: Resource.GenerateQueue.url,
    MessageBody: JSON.stringify({ id: record.id }),
  }));
  return record;
});

/** GET /sites : latest 50 sites. */
export const list = restHandler(async (e) => {
  requireGroup(e, "Admin");
  return listSites();
});

/** GET /sites/{id} : one site record (the UI polls this while generating). */
export const get = restHandler(async (e) => {
  requireGroup(e, "Admin");
  const site = await getSite(e.pathParameters?.id ?? "");
  if (!site) throw new HttpError(404, "Site not found");
  return site;
});

/** PUT /sites/{id} : replace the spec after a human edit. Slug is locked once set. */
export const update = restHandler(async (e) => {
  requireGroup(e, "Admin");
  const site = await getSite(e.pathParameters?.id ?? "");
  if (!site || !site.spec) throw new HttpError(404, "Site not found");
  const spec = parseSpec(JSON.parse(e.body ?? "{}"));
  if (spec.slug !== site.slug) throw new HttpError(400, "Slug cannot change after creation");
  const updated: SiteRecord = { ...site, spec };
  await putSite(updated);
  return updated;
});

/** POST /sites/{id}/publish : render every locale and upload to the sites bucket. */
export const publish = restHandler(async (e) => {
  requireGroup(e, "Admin");
  const site = await getSite(e.pathParameters?.id ?? "");
  if (!site || !site.spec) throw new HttpError(404, "Site not found");

  // Defence in depth: never write to an S3 prefix the record does not own.
  if (site.spec.slug !== site.slug) throw new HttpError(409, "Spec slug does not match the reserved slug");
  const files = renderSite(site.spec);
  await Promise.all(files.map((f) => s3.send(new PutObjectCommand({
    Bucket: Resource.Sites.name,
    Key: f.key,
    Body: f.body,
    ContentType: "text/html; charset=utf-8",
    CacheControl: "public, max-age=300",
  }))));

  const updated: SiteRecord = { ...site, status: "published", publishedAt: new Date().toISOString() };
  await putSite(updated);
  return updated;
});
