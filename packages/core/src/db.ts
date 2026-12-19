import { ConditionalCheckFailedException, DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DeleteCommand, DynamoDBDocumentClient, PutCommand, GetCommand, QueryCommand } from "@aws-sdk/lib-dynamodb";
import { Resource } from "sst";
import type { SiteRecord } from "./spec";
import { slugCandidates } from "./slug";

const doc = DynamoDBDocumentClient.from(new DynamoDBClient({}));

/** Save or overwrite a site record. gsi1 lists all sites newest first. */
export async function putSite(r: SiteRecord): Promise<void> {
  await doc.send(new PutCommand({
    TableName: Resource.Table.name,
    Item: { pk: `SITE#${r.id}`, sk: "META", gsi1pk: "SITES", gsi1sk: r.createdAt, ...r },
  }));
}

/** Load one site by id, or undefined if missing. */
export async function getSite(id: string): Promise<SiteRecord | undefined> {
  const out = await doc.send(new GetCommand({ TableName: Resource.Table.name, Key: { pk: `SITE#${id}`, sk: "META" } }));
  return out.Item as SiteRecord | undefined;
}

/** List the most recent sites (max 50). */
export async function listSites(): Promise<SiteRecord[]> {
  const out = await doc.send(new QueryCommand({
    TableName: Resource.Table.name,
    IndexName: "gsi1",
    KeyConditionExpression: "gsi1pk = :p",
    ExpressionAttributeValues: { ":p": "SITES" },
    ScanIndexForward: false,
    Limit: 50,
  }));
  return (out.Items ?? []) as SiteRecord[];
}

/**
 * Claim a unique slug for a site. Each attempt is one conditional write
 * (attribute_not_exists), so two requests racing for "acme" cannot both win.
 * Returns the slug that was actually reserved, e.g. "acme-2" if "acme" was taken.
 */
export async function reserveSlug(base: string, siteId: string): Promise<string> {
  for (const slug of slugCandidates(base)) {
    try {
      await doc.send(new PutCommand({
        TableName: Resource.Table.name,
        Item: { pk: `SLUG#${slug}`, sk: "OWNER", siteId },
        ConditionExpression: "attribute_not_exists(pk)",
      }));
      return slug;
    } catch (err) {
      if (err instanceof ConditionalCheckFailedException) continue; // taken, try the next candidate
      throw err;
    }
  }
  throw new Error("unreachable"); // slugCandidates never ends
}

/** Give a slug back, but only if this site still owns it. Used when generation fails. */
export async function releaseSlug(slug: string, siteId: string): Promise<void> {
  try {
    await doc.send(new DeleteCommand({
      TableName: Resource.Table.name,
      Key: { pk: `SLUG#${slug}`, sk: "OWNER" },
      ConditionExpression: "siteId = :id",
      ExpressionAttributeValues: { ":id": siteId },
    }));
  } catch (err) {
    if (!(err instanceof ConditionalCheckFailedException)) throw err;
  }
}
