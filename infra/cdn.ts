import { sitesBucket } from "./storage";

/**
 * Multi-tenant CDN. One bucket, one prefix per site: /<slug>/index.html.
 * A CloudFront Function maps the request to the right prefix:
 *   - custom wildcard host  acme.sites.example.com  -> /acme/...
 *   - default cloudfront.net host                   -> /<slug>/... (path-based preview)
 */
const oac = new aws.cloudfront.OriginAccessControl("SitesOac", {
  originAccessControlOriginType: "s3",
  signingBehavior: "always",
  signingProtocol: "sigv4",
});

const router = new aws.cloudfront.Function("SitesRouter", {
  runtime: "cloudfront-js-2.0",
  publish: true,
  code: `
function handler(event) {
  var req = event.request;
  var host = req.headers.host.value;
  var uri = req.uri;
  if (host.indexOf('.cloudfront.net') === -1) {
    uri = '/' + host.split('.')[0] + uri; // subdomain is the site slug
  }
  if (uri.charAt(uri.length - 1) === '/') uri += 'index.html';
  else if (uri.split('/').pop().indexOf('.') === -1) uri += '/index.html';
  req.uri = uri;
  return req;
}`,
});

export const distribution = new aws.cloudfront.Distribution("SitesCdn", {
  enabled: true,
  defaultRootObject: "",
  origins: [
    {
      originId: "sites",
      domainName: sitesBucket.nodes.bucket.bucketRegionalDomainName,
      originAccessControlId: oac.id,
    },
  ],
  defaultCacheBehavior: {
    targetOriginId: "sites",
    viewerProtocolPolicy: "redirect-to-https",
    allowedMethods: ["GET", "HEAD"],
    cachedMethods: ["GET", "HEAD"],
    compress: true,
    // AWS managed CachingOptimized policy
    cachePolicyId: "658327ea-f89d-4fab-a63d-7e88639e58f6",
    functionAssociations: [{ eventType: "viewer-request", functionArn: router.arn }],
  },
  restrictions: { geoRestriction: { restrictionType: "none" } },
  viewerCertificate: { cloudfrontDefaultCertificate: true },
});

/** Bucket policy lives outside the Bucket component and trusts only this distribution. */
new aws.s3.BucketPolicy("SitesBucketPolicy", {
  bucket: sitesBucket.name,
  policy: $jsonStringify({
    Version: "2012-10-17",
    Statement: [
      {
        Sid: "AllowCloudFrontRead",
        Effect: "Allow",
        Principal: { Service: "cloudfront.amazonaws.com" },
        Action: "s3:GetObject",
        Resource: $interpolate`${sitesBucket.arn}/*`,
        Condition: { StringEquals: { "AWS:SourceArn": distribution.arn } },
      },
    ],
  }),
});
