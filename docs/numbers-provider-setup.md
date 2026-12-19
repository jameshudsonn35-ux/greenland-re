# Temporary number provider setup

The numbers checkout uses PVAPins' server-side REST API v1. Use a scoped REST
key beginning with `sk_live_`. The separate account-wide key labelled for
"legacy endpoints" (used as `?customer=...`) is not valid for this integration
and will be rejected with HTTP 401. The app sends the REST key in the
`X-API-Key` header, which PVAPins accepts for REST API v1.

The API key must stay in the server environment; it is never sent to the
browser. Apply the additive schema changes with `npm run db:migrate` against
the intended database, then configure these values in `.env.local` for
development or in the deployment platform's secret settings for production:

```dotenv
NUMBERS_PROVIDER=default
NUMBERS_ENABLED=true
PVAPINS_API_KEY=replace_with_the_key_from_your_PVAPins_dashboard
NUMBERS_PRICE_MARKUP_PERCENT=25
NUMBERS_MINIMUM_MARKUP_CENTS=5
```

Create/copy the scoped REST key from the REST API section of the PVAPins
dashboard and grant `numbers:read`, `orders:create`, and `orders:read`:
<https://app.pvapins.com/user/api>. Do not commit the key or put it in a
`NEXT_PUBLIC_` variable. Restart the Next.js server after changing environment
values.

A 401 means the key is missing, invalid, or revoked; a 403 means the key lacks
a required permission. Test with a read-only REST endpoint before enabling
checkout.

`NUMBERS_ENABLED` defaults to `false`; leave it disabled until the PVAPins
account is funded, the database migration is applied, and a production smoke
test is complete. `NUMBERS_PRICE_MARKUP_PERCENT` and
`NUMBERS_MINIMUM_MARKUP_CENTS` set Greenland's customer-facing price. Retail
price is rounded up to cents and never falls below provider cost plus the
configured minimum markup.
The markup is included in the customer price but is not disclosed in the
customer interface. Each order records its retail amount, provider price, and
refund total; admins can review completed-order gross margin at
`/dashboard/admin/numbers`. No separate earnings ledger is needed because the
order records are the source of truth.

## Order and refund behavior

- The server checks PVAPins' live country, service, operator, stock and price
  before checkout. Country names and flag images come from Greenland's
  `countries` table. For this feature, provider-supported countries are offered
  when the local country row is active and not explicitly blocked; the global
  `allow_checkout` flag does not control PVAPins number availability.
- Service codes are read directly from PVAPins' `/services` response and sent
  unchanged. The `/operators` request is made with both the selected country
  and service; every returned operator and its price is shown as a separate
  route. REST `/services` returns names and codes but no logo field. The app
  supplements the service list with optional `picture` URLs from PVAPins'
  unauthenticated legacy `load_apps.php` catalog, matching only unique country
  and normalized service names. Missing or ambiguous logos use local brand
  assets or initials. The legacy catalog does not expose REST service codes;
  REST service codes, operator availability and prices remain authoritative.
  Legacy `id`, `link` and `deduct` values are never used for REST checkout.
- The wallet is debited atomically before provider provisioning. A unique
  idempotency key is reused for safe provider retries.
- The customer countdown follows the provider expiry. The cancel action is
  disabled until it reaches zero, and a refund is issued only after PVAPins
  reports the activation as expired or cancelled without a code.
- If provider submission is ambiguous (for example, a network timeout), the
  order stays in a pending state and is retried with the same idempotency key;
  it is not automatically refunded while the provider outcome is unknown.
- SMS codes are polled from the server and only returned to the order owner.

## Additional suppliers

The `number_providers` table includes the supplied provider protocols,
coverage, and indicative cost notes for future integration.
`NUMBERS_PROVIDER=default` selects the provider marked as default
in that table; PVAPins is the seeded default. `NUMBERS_PROVIDER=pvapins` can be
used to pin PVAPins explicitly.
The other entries are disabled and cannot be used for checkout until their
provider-specific API adapter, credentials, service mapping, cancellation and
refund behavior have been implemented and tested. Do not mark one active just
to bypass an outage; the current code will return an explicit unsupported
adapter error rather than send a request using an incompatible protocol.
