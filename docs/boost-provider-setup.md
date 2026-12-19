# Social boost provider setup

The boost catalogue uses the JustAnotherPanel SMM API v2 adapter, matching the provider selected in the Laravel reference project's `ProviderCatalogSeeder`. Credentials are read only from environment variables; they are never saved in the database or returned by the API.

Add these values to the local environment file used by this app (`.env.local`):

```dotenv
BOOST_JAP_API_URL=https://justanotherpanel.com/api/v2
BOOST_JAP_API_KEY=replace_with_the_key_from_your_provider_account
BOOST_JAP_CURRENCY=USD
BOOST_PRICE_MARGIN_PERCENT=25
BOOST_JAP_RESALE_AUTHORIZED=false
```

The adapter accepts HTTPS endpoints on `justanotherpanel.com` and the legacy `justanotherpanel.live` domain. Use the exact API endpoint shown in your account if it differs from the example. The key must be active for API v2. Keep the key private and do not commit `.env.local`.

`BOOST_JAP_RESALE_AUTHORIZED` is an explicit operator attestation, not a provider feature or proof of permission. Leave it `false` until you have written permission to resell the provider's services and have confirmed the specific service is lawful and allowed by its target platform. The checkout requires this flag to be `true`; it also requires each service mapping to be policy-approved, successfully test-ordered, and active.

## Initial setup

1. Apply the database migration and seed the provider/platform rows:

   ```powershell
   npm run db:migrate
   npm run db:seed-boost
   ```

2. After adding the provider values above, import the current standard service list:

   ```powershell
   npm run boost:sync-catalog
   ```

   Imports are drafts: new rows are inactive, pending policy review, and untested. Services requiring custom comments or unsupported order parameters are not imported. A large unexpected disappearance or a greater-than-100% rate change deactivates affected services for review.

3. Sign in as an admin and open `/dashboard/admin/boost`. Review each service's target platform, type, provider terms and platform policy. Run a small real test order only after authorization; then record the policy review and test result and activate the service. Syncing never auto-publishes a service.

4. Set `BOOST_JAP_RESALE_AUTHORIZED=true` only after the written authorization requirement is satisfied. Restart the Next.js server after changing environment values.

Orders are priced server-side in USD, debited from the customer's USD wallet, and sent once to the provider. A clear provider rejection triggers a wallet refund. A timeout or unclear response is held for review and is never automatically retried, because the provider may already have accepted it. Customers can refresh provider status from order history; confirmed undelivered quantities are refunded proportionally.

For automatic status reconciliation, schedule `npm run boost:sync-orders` every five minutes with Windows Task Scheduler (or your host's scheduler). It safely polls pending orders, settles confirmed partial/final delivery and flags submissions that were interrupted before confirmation. Customers can also refresh a provider-confirmed order from order history. Cancellation/refill actions are not currently exposed.

The adapter intentionally does not promise a delivery start time, organic-looking engagement, or guaranteed retention.
