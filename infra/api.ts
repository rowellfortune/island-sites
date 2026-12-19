import { table, sitesBucket } from "./storage";
import { userPool, userPoolClient } from "./auth";

/** Anthropic key: set once with `sst secret set AnthropicKey <key>`. */
export const anthropicKey = new sst.Secret("AnthropicKey");

export const api = new sst.aws.ApiGatewayV2("Api", {
  cors: true,
});

const authorizer = api.addAuthorizer({
  name: "Cognito",
  jwt: {
    issuer: $interpolate`https://cognito-idp.us-east-1.amazonaws.com/${userPool.id}`,
    audiences: [userPoolClient.id],
  },
});

/** Generation runs off-request: API returns at once, the worker does the 15-40s AI call. */
export const generateQueue = new sst.aws.Queue("GenerateQueue", { visibilityTimeout: "3 minutes" });
generateQueue.subscribe(
  {
    handler: "packages/functions/src/worker.handler",
    link: [table, anthropicKey],
    timeout: "2 minutes",
    memory: "512 MB",
  },
  { batch: { size: 1 } },
);

const shared = {
  link: [table, sitesBucket, anthropicKey, generateQueue],
  timeout: "60 seconds" as const, // generation takes 15-40s
  memory: "512 MB" as const,
};
const opts = { auth: { jwt: { authorizer: authorizer.id } } };

api.route("POST /sites", { handler: "packages/functions/src/api.generate", ...shared }, opts);
api.route("GET /sites", { handler: "packages/functions/src/api.list", ...shared }, opts);
api.route("PUT /sites/{id}", { handler: "packages/functions/src/api.update", ...shared }, opts);
api.route("GET /sites/{id}", { handler: "packages/functions/src/api.get", ...shared }, opts);
api.route("POST /sites/{id}/publish", { handler: "packages/functions/src/api.publish", ...shared }, opts);
