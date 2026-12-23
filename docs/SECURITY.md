# Threat model

How to report a problem is in [`SECURITY.md`](../SECURITY.md) at the repository root. This page says what the
site protects, so a change can be judged against it.

## What there is to protect

1. **What a visitor types.** Prices, suppliers and quantities are business data. They must not reach the operator
   or any server.
2. **A correct result.** A wrong amount can lead to a wrong payment or a wrong complaint.
3. **The live site.** A push to `main` deploys it.

## What there is not

No server code, accounts, database, payments, uploads or secrets. Protections for those would add work and no safety.

## Rules that must hold

- **No typed data leaves by itself.** Nothing typed goes into a request, the page address, analytics or a log. The
  only ways out are the visitor's own actions: their mail app, a copy to the clipboard, a PDF, or the price list saved as a file.
- **WhatsApp opens empty.** The letter is copied to the clipboard and never put into the link.
- **Everything loads from the site itself.** The Content Security Policy in `vercel.json` allows no other origin and
  no inline script. Do not loosen it.
- **Typed text is escaped** before it goes into HTML (`esc` in `site/result-view.js`), or set as text.
- **Browser storage and loaded files are not trusted.** Price entries go through `validEntries` in `site/app.js`. Only the price memory and the language
  are stored, and only when the visitor uses them.
- **The privacy text matches the code.** A change to storage, sharing or analytics changes `site/impressum.html` and
  the README in the same branch.
- **The repository is public, history included.** No real invoices, private addresses or keys.

## Accepted

- Someone with access to the visitor's device or browser profile can read the price memory.
- Vercel, as host, sees normal request data, and Vercel Web Analytics counts page views as the privacy page describes.
