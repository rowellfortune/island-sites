import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyResultV2 } from "aws-lambda";

type Handler = (e: APIGatewayProxyEventV2WithJWTAuthorizer) => Promise<unknown>;

/** Throw this to return a specific HTTP status. */
export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

/**
 * Wrap a handler: JSON in, JSON out, errors mapped to status codes.
 * Response shape is always { success, data } or { success, error }.
 */
export function restHandler(fn: Handler) {
  return async (e: APIGatewayProxyEventV2WithJWTAuthorizer): Promise<APIGatewayProxyResultV2> => {
    const headers = { "content-type": "application/json" };
    try {
      const data = await fn(e);
      return { statusCode: 200, headers, body: JSON.stringify({ success: true, data }) };
    } catch (err) {
      const status = err instanceof HttpError ? err.status : err instanceof Error && err.name === "ZodError" ? 400 : 500;
      if (status === 500) console.error(err);
      const message = status === 500 ? "Internal error" : (err as Error).message;
      return { statusCode: status, headers, body: JSON.stringify({ success: false, error: message }) };
    }
  };
}

/**
 * Enforce a Cognito group on the verified JWT. The API Gateway authorizer only proves
 * "logged in"; without this check any user in the pool could call the API.
 * Returns the claims so handlers can read the user id.
 */
export function requireGroup(e: APIGatewayProxyEventV2WithJWTAuthorizer, group: string): Record<string, unknown> {
  const claims = e.requestContext.authorizer.jwt.claims as Record<string, unknown>;
  // API Gateway flattens the groups array into a string such as "[Admin Reviewer]".
  const raw = String(claims["cognito:groups"] ?? "");
  const groups = raw.replace(/[\[\]]/g, "").split(/[\s,]+/).filter(Boolean);
  if (!groups.includes(group)) throw new HttpError(403, "Forbidden");
  return claims;
}
