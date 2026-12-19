# Airtime and data provider setup

The Laravel top-ups hub is checkout-disabled and has no airtime provider adapter to port. This app uses Reloadly as its first global airtime provider; it does not advertise other providers that have not been integrated and tested.

## Environment

Add these server-only values to the root `.env.local` file, or to the production hosting environment:

```dotenv
TOPUPS_ENABLED=false
TOPUPS_PROVIDER=reloadly
RELOADLY_ENVIRONMENT=sandbox
RELOADLY_CLIENT_ID=
RELOADLY_CLIENT_SECRET=
TOPUPS_PRICE_MARGIN_PERCENT=10
```

Use the sandbox client ID and secret first. For live traffic, use the separate live credentials and set `RELOADLY_ENVIRONMENT=live`. Keep both credentials private: do not add a `NEXT_PUBLIC_` prefix, commit them, or paste them into support requests. Restart the Next.js server after changing environment variables.

`TOPUPS_ENABLED` defaults to `false`; leave it disabled until the sandbox flow has been checked and the Reloadly account is funded and ready. `TOPUPS_PRICE_MARGIN_PERCENT` is the server-side markup (0–300); all customer prices are calculated from the provider's USD sender amount and rounded up to cents. Checkout requires a USD customer wallet and provider-denominated USD offers.

## Database and country availability

Apply the schema migration:

```powershell
npm run db:migrate
```

The country chooser intersects Reloadly's live supported-country list with local `countries` rows. A country must be active, have `allow_checkout=true`, and not have `risk_level='blocked'`. Country seeding preserves admin launch controls, so seed the local country table if needed and then enable only the countries approved for checkout in the country settings. Do not enable every country just to populate the picker.

## Sandbox test

1. Configure the sandbox credentials and keep `TOPUPS_ENABLED=false` initially.
2. Restart the app and confirm that the country list and network offers load in preview mode. Only current provider offers are shown; no sample prices or carriers are used.
3. To exercise a sandbox purchase, set `TOPUPS_ENABLED=true` only on a non-production environment with a test wallet. Sandbox orders still debit Greenland's wallet, even though Reloadly does not process a live recharge.
4. Use a Reloadly sandbox test number and test operator from the Reloadly account documentation. Check the recipient, provider amount, destination amount, and USD total before submitting.
5. Confirm the transaction and its status in Reloadly, then check the corresponding order and wallet transaction in Greenland.
6. Before switching environments, reconcile every pending sandbox order. Then configure live credentials, confirm the provider account has sufficient USD funds, and set `TOPUPS_ENABLED=true` to enable live checkout.

The request is revalidated against the provider before wallet debit. A clear provider rejection refunds the wallet. Timeouts, unconfirmed responses, and unknown statuses are held for reconciliation and are never automatically resubmitted or refunded. Refreshing an order checks Reloadly's transaction report using the custom identifier. Schedule this command every five minutes for background reconciliation:

```powershell
npm run topups:sync-orders
```

If Reloadly has no report yet, the order remains in review with the charge held. Support must verify the provider dashboard before resolving it; do not refund or submit a replacement while delivery is uncertain.
