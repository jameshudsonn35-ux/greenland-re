# Gifting setup and fulfillment

Apply the gift tables and initialize the catalogue with:

```sh
npm run db:migrate
npm run db:seed-gifts
```

Set `GIFT_RECIPIENT_ENCRYPTION_KEY` to a stable, randomly generated 32-byte value encoded as 64 hexadecimal characters. Keep it private and backed up with the deployment secrets; recipient details and digital delivery codes cannot be decrypted if this key is lost or changed.

Gift purchases are debited from the buyer's wallet and enter the admin fulfillment queue as pending. The current implementation does not connect to a gift supplier: staff must arrange physical delivery, and must enter the actual digital code or redemption link before marking a digital gift delivered. Cancellation by an admin refunds the full wallet charge.

The starter location list is in `src/lib/gift-locations.ts`; replace it with managed country, state, and city tables when those become available.
