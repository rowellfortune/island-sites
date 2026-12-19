# Island Sites

Internal AI site builder for Guyana and Suriname. Built on SST v3.

A team member writes a short brief. Claude returns a validated JSON site spec. A deterministic renderer turns the spec into static HTML in English and, for Suriname, Dutch. Sites publish to a private S3 bucket behind CloudFront.

## How it works

1. `POST /sites` saves the brief, reserves a unique slug, and queues generation.
2. An SQS worker calls Claude with a forced tool call and validates the result with zod.
3. The admin UI polls until the draft is ready. You edit copy and colours with a live preview.
4. Publish renders every locale and uploads to `s3://<sites bucket>/<slug>/`.
5. A CloudFront Function maps the host or path to the slug prefix.

## Layout

| Path | Purpose |
| --- | --- |
| `infra/` | SST infrastructure: table, bucket, Cognito, CDN, API, admin site |
| `packages/core` | Spec schema, regional presets, renderer, generator, DynamoDB access |
| `packages/functions` | API handlers and the generation worker |
| `packages/web` | Admin UI (Vite, React, TypeScript) |

## Deploy

```bash
npm install
npx sst secret set AnthropicKey <your-key> --stage dev
npx sst deploy --stage dev
```

If `secret set` fails before the first deploy, deploy once and set the secret afterward.

Create your login. Every endpoint requires the `Admin` group.

```bash
aws cognito-idp admin-create-user --user-pool-id <userPoolId> --username you@example.com
aws cognito-idp admin-add-user-to-group --user-pool-id <userPoolId> --username you@example.com --group-name Admin
```

## Develop

```bash
npm run typecheck
npm test
```

## Known gaps

- No delete or unpublish.
- CORS allows any origin. Restrict it to the admin URL once you have a domain.
- Wildcard subdomains only. Custom client domains need per-domain certificates.
- Nothing has been deployed or run against the real Claude API yet.
