import { api } from "./api";
import { userPool, userPoolClient } from "./auth";
import { distribution } from "./cdn";

/** Admin UI: Vite + React, served from S3 + CloudFront by SST. */
export const web = new sst.aws.StaticSite("Admin", {
  path: "packages/web",
  build: { command: "npm run build", output: "dist" },
  environment: {
    VITE_API_URL: api.url,
    VITE_USER_POOL_ID: userPool.id,
    VITE_CLIENT_ID: userPoolClient.id,
    VITE_CDN_DOMAIN: distribution.domainName,
  },
});
