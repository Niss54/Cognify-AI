# Cognify studio on Neon

The [Motion Lab demo](devpost/site/index.html) runs offline. The full Next.js studio uses PostgreSQL.

## Local setup

Install and build the workspace packages following the [studio instructions](README.md). Use Node 22.17 or later. Set STUDIO_DATABASE_URL to the direct Neon connection for the cognify_studio role with TLS. On this Windows machine the launcher can also load the current user's encrypted local configuration from .private/studio.dpapi. The vault and cognify-ai.yml are private.

Run `npm run neon:studio` and open the loopback address printed by Next.js. The classroom alias runs the same launcher. A local PORT override selects another port. Set provider secrets on the server only. For object storage the launcher reads AWS_ENDPOINT_URL_S3, AWS_REGION, AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY and selects the assets bucket.

The optional NEON_DNS_FALLBACK=google retries failed Neon hostname lookups using Google DNS over HTTPS. Omit it where the system resolver works.

## Database maintenance

The migration command `npm run neon:migrate` checks the expected project, branch, role and schema before applying pending migrations. Review the target and pending changes first. The command verifies checksums and reports exposed table privileges. Keep the private schema outside anonymous API access. Never upload the workspace, local provider config or vault as the demo.
