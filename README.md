# Two-Hands · Second-hand marketplace

[Open storefront](https://two-hands-web.onrender.com) · [Try both roles without signing up](https://two-hands-web.onrender.com/#try) · [Browser test](scripts/guest-flow.mjs)

A Thai-language marketplace for one-off items. Sellers publish photos and choose fixed prices or timed auctions. Buyers can inspect seller profiles, order items, arrange pickup or shipping, and review completed purchases. Administrators review shops and reports. Payments are simulated throughout. Store review is manual and does not verify government identity.

![Buyer and seller guest walkthrough](docs/start.png)

## Try it in one browser

1. Click **ลองซื้อ–ขายโดยไม่สมัคร**. Choose **ลงขายสินค้า** to list a sample item with a gallery image, or **เลือกซื้อสินค้า** to start with an existing one.
2. Add an item, check out and try a declined payment. Retry with **จำลองชำระสำเร็จ**.
3. On the receipt choose **ให้ร้านเตรียมสินค้า**, then **เริ่มเตรียมสินค้า** and **แจ้งพร้อมรับสินค้า**.
4. Switch back to the buyer, confirm receipt and leave a star rating. Reopen the trial orders to see the review. Use **เริ่มทดลองใหม่** to reset.

The two guest roles share one browser session. Trial data is temporary, expires after 24 hours or server restart and is separate from public listings and seller scores. Use fictional details. Close the dialog to browse the marketplace. Auctions and public listings use registered accounts.

<img src="docs/stars.png" width="280" alt="Four-star review on a 390 px screen">

## Architecture

```mermaid
flowchart LR
  UI[HTML · CSS · JavaScript] --> API[Node.js on Render]
  API -->|Member requests| Auth[Supabase Auth]
  API -->|User-scoped RPC| DB[PostgreSQL · RLS]
  API --> Storage[Private product photos]
  API -->|Guest walkthrough| Trial[In-memory SQLite]
```

[Server entry point](scripts/serve.js) · [Member API](server/supabase-app.js) · [Database migrations](supabase/migrations) · [Guest API](server/presentation-app.js)

## Run locally

Use Node.js 24. The local SQLite preview and guest walkthrough require no cloud credentials or runtime packages.

```sh
git clone https://github.com/BEMO-Panu/Two-Hands-Web.git
cd Two-Hands-Web
npm start
```

Open http://localhost:4173/ and click the trial button. For the full member experience use a dedicated Supabase project, apply migrations in filename order and configure the environment using [.env.example](.env.example). Set DATA_PROVIDER to supabase, APP_ORIGIN to the exact origin, and set SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and a private APP_KEY. Configure verification and recovery redirects, outgoing email and auction scheduling in Supabase. Keep secrets out of Git.

## Reproduce the checks

```sh
npm run check
npm test
```

For the optional Chromium test, keep the local server running and use a second terminal.

```sh
npm install --no-save --package-lock=false playwright@1.66.0
npx playwright install chromium
node scripts/guest-flow.mjs
```

On 17 December 2026, 99 Node tests passed locally. The guest journey passed in Chromium at 1440, 390 and 320 px, including decline/retry, seller preparation, receipt, a four-star review and persistence after reload. The browser checks exercise temporary guest sessions. Hosted member email, real device testing and independent buyer/seller acceptance need separate verification.

- [Order and review tests](test/presentation-flow.test.mjs) cover purchase retries, early reviews, invalid ratings, duplicate reviews and session isolation.
- [Member review SQL checks](supabase/tests/product-reviews.sql) cover ownership, confirmed handoff and separate sample ratings.
- [Isolation tests](test/presentation-isolation.test.mjs) check that switching guest roles creates no member authentication.

## Project decisions and AI collaboration

The project brief called for seller verification, auctions and post-purchase reviews. The project owner set the requirements, selected simulated checkout and provided feedback from the running interface. Codex subagents worked on the rating form, review display and QA cases. The main agent integrated the changes and ran automated checks.

Two design decisions illustrate how the team handled edge cases. A guest role switch affects only an isolated order, so visitors can inspect both sides without shared passwords. A product can have more reviews than the 20 displayed, so the UI uses the database average and labels the latest subset. The rating selector follows the visual order of stars for keyboard navigation.
