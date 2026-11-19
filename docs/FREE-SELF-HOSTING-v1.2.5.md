# Free software and hosting limits

The v1.2.5 update does not require a paid AI API, paid database product or Cloudflare Load Balancing. Its models run locally using pinned open model weights. Existing Apache/MIT model notices and runtime package licences are retained. Model downloads/inference do not create an external per-request AI bill.

The selected traffic-balancing implementation is self-hosted HAProxy, free open-source software. The generator does not produce paid Cloudflare load-balancer payloads, call billing APIs, create subscriptions or provision AWS/Azure resources. Azure is not created. Existing production configuration remains unchanged.

Self-hosted database/runtime, persistent media files and the existing notification implementation are retained. You can run them on equipment/resources you already own. This does not make compute, storage, electricity, Internet bandwidth or third-party hosting universally free. AWS/Azure free allowances are limited and account/region dependent; quotas and alerts are not a promise of a zero bill. No cloud service was enabled here.

Reels/photos need actual storage and bandwidth. There is no unlimited free hosting/streaming guarantee. Cloudflare's free proxy/tunnel has service-specific conditions for video and large files; do not treat it as an unrestricted free video CDN. Review the provider's current conditions before student publication. This update does not migrate media, add a paid CDN or change existing providers.

Use the existing AWS server only within your chosen budget/resources, run private model checking on suitable existing hardware, and keep paid add-ons disabled. The checker needs sufficient CPU/RAM; its Docker memory limit does not supply extra RAM. Local model weights are downloaded through the provided setup and excluded from the source ZIP. No custom classifier accuracy or support for every language is implied by free availability.
