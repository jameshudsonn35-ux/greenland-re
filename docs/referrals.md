# Referral rewards

The referral program attributes signups through `/register?ref=CODE`. A signup alone never earns a reward. A referred user qualifies when their first non-refunded, completed paid order is found in the order ledger. Sandbox-funded activity is excluded. The reward stays pending for the configured review period, then is credited to the referrer's wallet by the settlement job. If the order is refunded after payout, the reward is reversed and recorded in the wallet ledger.

## Production configuration

Set these variables in the production application and scheduled-job environments:

```env
REFERRALS_ENABLED=true
REFERRAL_ORDER_REWARD_CENTS=500
REFERRAL_HOLD_DAYS=7
```

`REFERRALS_ENABLED` defaults to off in production and must be explicitly enabled. Referral links use the current browser origin followed by `/register?ref=CODE`. The reward is in cents, so `500` is USD 5.00; the hold period must be 1–90 days.

Deploy both generated database migrations before enabling the program. Schedule `npm run referrals:settle` every 15 minutes (or more frequently) with `NODE_ENV=production`, the same `DATABASE_URL` as the application, and the referral settings above. The job is safe to retry; it locks each referral while qualifying, paying, or reversing it. Do not run this command against a development or test database.

## Payment readiness

Production registration no longer grants sandbox wallet credit, and sandbox purchases do not qualify. The current wallet deposit endpoint still returns HTTP 503 in production until a live payment provider is configured. Referral settlement does not make deposits or purchases real by itself; configure and verify a production payment provider before enabling referrals for real customers.

The current reward is for a referred friend's first completed paid order only. Seller-verification rewards are not issued by this implementation.
