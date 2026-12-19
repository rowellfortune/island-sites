/** Single-table DynamoDB design: all entities share pk/sk. */
export const table = new sst.aws.Dynamo("Table", {
  fields: { pk: "string", sk: "string", gsi1pk: "string", gsi1sk: "string" },
  primaryIndex: { hashKey: "pk", rangeKey: "sk" },
  globalIndexes: { gsi1: { hashKey: "gsi1pk", rangeKey: "gsi1sk" } },
});

/** Published static sites. Private: only CloudFront (via OAC) may read. */
export const sitesBucket = new sst.aws.Bucket("Sites", {
  // access omitted on purpose: bucket stays private, publicAccessBlock stays on.
  versioning: true,
});
