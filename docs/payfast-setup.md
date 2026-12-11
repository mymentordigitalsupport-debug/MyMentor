# PayFast setup

This integration uses PayFast's hosted one-time checkout. The app signs the checkout fields; course access is granted only after a PayFast Instant Transaction Notification (ITN) passes signature, source-IP, merchant, amount, order-reference, and PayFast server-confirmation checks. Returning to `/payments` never grants access.

The complete migration chain and synthetic R29, R50, and R79 database flows passed in the separate Supabase test project. Real PayFast sandbox checkout and ITN delivery remain untested until merchant credentials and a public HTTPS preview URL are available. No PayFast migration has been applied to production.

## Configuration

Set these server-side variables in the appropriate Vercel environment; keep values out of Git and chat:

| Variable | Sandbox preview | Production |
| --- | --- | --- |
| `PAYFAST_MODE` | `sandbox` | `live` |
| `PAYFAST_MERCHANT_ID` | Sandbox merchant ID | Live merchant ID |
| `PAYFAST_MERCHANT_KEY` | Sandbox merchant key | Live merchant key |
| `PAYFAST_PASSPHRASE` | Sandbox security passphrase | Live security passphrase |
| `PAYFAST_SITE_URL` | Public HTTPS preview origin | `https://www.mymentor.digital` |

The option stays disabled until all five values are present. The app refuses sandbox mode on the production Vercel environment or the production domain, and refuses live mode on a preview Vercel environment. The merchant key appears in PayFast's required browser form; the passphrase stays on the server.

The PayFast notification URL is `PAYFAST_SITE_URL/api/payments/payfast/notify`. Return and cancel URLs are on the same origin. A local `localhost` URL cannot receive ITNs; use a publicly reachable HTTPS preview for sandbox testing. Ensure deployment protection does not block PayFast's notification request.

## Validation before launch

1. Apply the three `2026121000000*` PayFast migrations to the separate test project. Never use the production database as the first test target.
2. Configure a PayFast sandbox merchant and a public preview callback URL. Test R29, R50 upgrade, and R79; verify the price comes from `payment_products`, not browser input.
3. Verify a completed ITN grants exactly one entitlement and one audit event, including duplicate delivery and a late ITN after a member cancelled locally. A late confirmation closes another unpaid request; an EFT already under review needs reconciliation by an admin.
4. Verify invalid signatures, wrong merchant IDs, changed amounts, wrong references, invalid source IPs, and failed PayFast server confirmation grant no access.
5. Verify return/cancel browser redirects grant no access. Check an abandoned checkout can be retried or cancelled.
6. Switch only the production Vercel environment to live credentials after approval. Test a real transaction and its notification before announcing PayFast availability.

PayFast's [custom integration documentation](https://developers.payfast.co.za/documentation/) specifies ordered form fields, URL encoding, MD5 signatures, hosted checkout URLs, ITN validation, and published source IP ranges. [Vercel documents](https://vercel.com/docs/headers/request-headers) its forwarded client-IP headers and spoofing protection. Recheck PayFast's IP list when the provider changes it.
