/// <reference path="./.sst/platform/config.d.ts" />

/**
 * Island Sites: internal AI site builder for Guyana and Suriname.
 * All infrastructure lives in ./infra and is imported dynamically.
 */
export default $config({
  app(input) {
    return {
      name: "island-sites",
      removal: input?.stage === "production" ? "retain" : "remove",
      protect: ["production"].includes(input?.stage),
      home: "aws",
      providers: { aws: { region: "us-east-1" } }, // CloudFront functions + ACM live in us-east-1
    };
  },
  async run() {
    const storage = await import("./infra/storage");
    const auth = await import("./infra/auth");
    const cdn = await import("./infra/cdn");
    const api = await import("./infra/api");
    const web = await import("./infra/web");

    return {
      api: api.api.url,
      admin: web.web.url,
      userPoolId: auth.userPool.id,
      sitesCdn: cdn.distribution.domainName,
      sitesBucket: storage.sitesBucket.name,
    };
  },
});
