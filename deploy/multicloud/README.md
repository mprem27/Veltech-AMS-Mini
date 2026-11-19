# AWS and Azure active/active deployment plan

This is an opt-in plan generator, not a deployment. Existing Compose/Docker/cloud configuration is unchanged. Actual Azure origin addresses, certificates, shared state and an available global entry point are required before live failover is possible.

## State before traffic

Deploy the same reviewed Campus/web/Academic version and moderation worker on AWS and Azure. Both Campus services must use the SAME database, durable service/encryption keys, cookie settings, app public origin and media namespace. Keep the existing Campus and Academic database namespaces separate, and share each namespace among its corresponding cloud replicas. Do not merge their user collections or create a second independent database with a copy of students. Database availability needs its own replication/quorum design; a single database or media host failing still affects both clouds. Mongo-style replicas need a suitable quorum and failure-domain plan, not two unrelated writable primaries. Back up and test restore before traffic changes.

Campus uses persistent shared metadata; university HTTP sessions remain on their Academic owning node. Set the SAME complete ACADEMIC_API_URLS list on both Campus clouds using stable private HTTPS node URLs. Node IDs are derived from URLs: keep them unchanged. New CAPTCHA challenges can fail over to a healthy node; existing challenge answers/login/refresh remain pinned and are never replayed on another node. Losing a university-session node requires a new CAPTCHA; saved academic records remain available when their shared database is available. Do not expose private Academic/ML ports to the public Internet. Use TLS/private networking and the existing service keys.

The existing media layer uses files. Both clouds and their ML workers must see the same persistent files with suitable private cross-cloud storage/replication. Separate local Docker volumes are NOT shared. The optional moderation overlay mounts campus-media within one host; adapt the persistent shared mount on BOTH hosts before checking media. A cloud-local-only shared volume is still a single failure domain. Notification delivery and durable jobs use the shared database; check deduplication and provider secrets in both clouds.

## Generate reviewable plans

Copy config.example.json to a private/local task config. Replace the two direct HTTPS origin hostnames. They must not point back to the public load-balanced DNS name, a proxied hostname that loops to it, or the same origin. Confirm the four shared-state prerequisites only after verifying them. Then:

```powershell
node scripts/multicloud-plan.mjs path/to/config.json artifacts/multicloud-plan
# Optional read-only readiness probes of the two supplied origins:
node scripts/multicloud-plan.mjs path/to/config.json artifacts/multicloud-plan --probe
```

This generates haproxy.cfg using free HAProxy software. It does not read API tokens, provision resources, change DNS, apply a paid subscription or publish anything. No paid load-balancer plan is generated.

## Entry point choices

The generated HAProxy configuration uses verified TLS to both origins, weighted round-robin, active Campus/database health checks and a secure affinity cookie. One healthy origin receives the traffic; both healthy origins share new sessions according to weights. Health changes take detection time. Writes are not automatically replayed: an ambiguous failed POST/upload/payment must not be duplicated. Configure the existing origin proxy to recognize the app's public hostname, and install a valid origin certificate covering it. Trust only the actual edge proxy IPs/subnets using CAMPUS_TRUST_PROXY; never trust all forwarded headers.

Run HAProxy on an independently available HTTPS edge with your certificate mounted privately at /etc/haproxy/tls/site.pem, frontend port8443 mapped to the public443. Validate with your installed HAProxy `haproxy -c -f haproxy.cfg` before applying. HAProxy is free software; its host/network still have costs. An edge on the SAME AWS host is not protection against that AWS host failing. Two DNS A records alone do not provide reliable health-based HTTP failover. Redundant edge/DNS infrastructure must be configured separately.

Use your existing Cloudflare free DNS setup without enabling Cloudflare Load Balancing, a paid add-on. HAProxy supplies the health-aware origin balancing. Its edge host must itself remain available; free DNS alone cannot replace a redundant entry point. Cloudflare Tunnel replicas can offer additional ingress availability for supported traffic, but replicas alone are not weighted/health-aware origin load balancers. If adopting replicas later, place a health-aware local proxy behind each replica and test the actual failure path. No tunnel changes are made by this generator.

Do not assume Cloudflare's free web proxy/tunnel is an unlimited free video CDN. Its service-specific conditions for video/large files still apply. A college reels service needs a media delivery design and storage/bandwidth budget that fits the selected provider. The current private media layer remains unchanged; no free unlimited storage/streaming claim is made.

Official references: [HAProxy health/failover](https://www.haproxy.com/documentation/haproxy-configuration-tutorials/reliability/retries/), [Cloudflare tunnel availability](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/configure-tunnels/tunnel-availability/), [Cloudflare routing and content conditions](https://developers.cloudflare.com/tunnel/concepts/routing/).

## Rollout and failure drill

Start with Azure outside the live pool. Verify its database/service keys, a restricted-role login, media access, notifications and private model readiness. Confirm both origins serve `/api/campus/health` with connected database. Validate the generated edge config. Back up current edge/DNS, then add the second origin through your approved deployment process, initially with lower weight. Monitor errors and shared-state consistency before equal weights.

On staging, stop only the AWS Campus origin and confirm new requests route to Azure; restore it and verify recovery. Repeat for Azure. Then test one Academic owner failing (expect CAPTCHA reconnection), model unavailability (private waiting and automatic recovery), shared media/DB failure (must not falsely claim healthy/full functionality), interrupted uploads, duplicate payment/webhook delivery and rollback to the previous known edge config. Existing connections/in-flight writes cannot be promised uninterrupted.

No live cloud failover, HAProxy container validation, DNS change or Azure provisioning was performed in this delivery. Generator/config validation tests are not a substitute for the staging drill.
