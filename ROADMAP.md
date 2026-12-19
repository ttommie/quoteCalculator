# Niche Quote Calculator: Development Roadmap

**Product:** A free web tool where small service owners (starting with pressure washing) enter job details, get an instant price, and download a professional quote PDF to send to the customer. Paid tier ($9–19/mo) adds branding, saved customers, invoices and payment links.

**Rule for this project:** every phase starts with a written plan, gets built, then gets checked with you before the next phase starts.

---

## Guiding decisions (proposed, need your OK)

| Decision | Proposal | Why |
|---|---|---|
| First trade | Pressure washing | Clear search demand, simple pricing (per sq ft), active communities |
| Tech stack | Static site: HTML + CSS + plain JavaScript, built with Vite | No server, no cost, fast pages, easy for Claude to maintain |
| PDF creation | In the browser (jsPDF library) | No server needed; customer data never leaves the user's device |
| Saving data (free) | Browser localStorage | No logins needed for v1 |
| Hosting | Cloudflare Pages (free) | Free, fast, custom domain support, room to add server functions later |
| Code storage | Git + GitHub (free) | Version history, and Cloudflare deploys from it automatically |
| Logins + payments (later) | Supabase (free tier) for accounts, Lemon Squeezy or Stripe for subscriptions | Both free until you earn money; only added once people actually use the free tool |
| Multi-trade design | Pricing lives in one config file per trade | Adding window cleaning or lawn care later = new config + new landing page, same code |

**Only real cost:** a domain name (~$10–15/year). Optional at first; Cloudflare gives a free `*.pages.dev` address.

---

## Phase 0: Setup and research (half a day)

- Research typical pressure washing prices (driveways, house siding, decks, fences, roofs, patios) so default prices are realistic, with low/typical/high ranges.
- Look at 3–5 existing competitor tools to find what to copy and what to beat.
- Set up the project: Git repo, Vite, folder structure, a pricing config file.
- **Checkpoint:** you approve the default price list and the job types.

## Phase 1: The calculator (core MVP)

- Pick services (driveway, house wash, deck, fence, roof, patio, gutters…), enter square footage or linear feet, choose surface/condition (light, normal, heavy staining).
- Add-ons: sealing, rust removal, oil stain treatment, minimum job charge, travel fee.
- Owner can adjust their own rates (saved in the browser).
- Live total with line items. Works well on a phone, since most owners quote from their truck.
- **Checkpoint:** you test it on your phone and computer and try a few realistic jobs.

## Phase 2: Quote PDF

- Fields for business name, phone, email, logo upload; customer name, address; quote number, date, valid-until date, notes/terms.
- Generate a clean, professional PDF with line items and a total.
- Share options: download PDF, and on phones use the native share sheet (text/email the PDF).
- Free version adds a small "Made with [tool name]" footer (this is free advertising).
- **Checkpoint:** you generate a few quotes and judge whether you'd be proud to send one.

## Phase 3: Landing page and search (SEO)

- Home page that is the calculator plus helpful content: "How much to charge for pressure washing," price tables, FAQ.
- Separate pages for high-intent searches: driveway cleaning price, house washing price, deck cleaning price.
- Page titles, descriptions, structured data (FAQ schema), sitemap, fast load times.
- Pick a product name and (optionally) buy the domain.
- **Checkpoint:** you review the copy and the name.

## Phase 4: Launch-ready on your computer (done)

- The full site runs locally with `npm start`, exactly as it will live: pages, page-not-found page, security headers, the quote counter and the private stats page. No accounts needed.
- Quote counter: download / share / copy counted per day, action name only (code in `functions/`).
- Feedback link, shown once `feedbackUrl` is set in `site.config.js`.
- Test quotes downloaded with `npm run dev` are saved to `quote-pdf-test/` (not uploaded to GitHub).
- End-to-end check of every page and feature; phone test steps in `docs/testing.md`.
- **Checkpoint:** you try it on your computer and phone.

## Phase 5: Go live (when you're ready)

- Deploy to Cloudflare Pages from GitHub, add the KV store (`EVENTS`) and the `STATS_KEY` secret. The code is already prepared for this.
- Buy and connect the domain; update `url` in `site.config.js`; redirect the `pages.dev` address with Cloudflare's Bulk Redirects.
- Turn on Cloudflare Web Analytics (visits, no cookies).
- Create the Tally feedback form and add its link.
- Submit the site and sitemap to Google Search Console.
- Test Share on a real iPhone and Android phone (it needs the https address).
- **Checkpoint:** live site works end to end on real devices.

## Phase 6: Get real users (you, with Claude helping write posts)

- Post as a free tool in r/pressurewashing and 2–3 Facebook groups. Lead with being useful, not with selling. Read each community's self-promotion rules first.
- Offer to set up custom pricing for anyone who asks.
- Collect feedback: what's missing, what's confusing, would they pay, for what.
- **Checkpoint:** decide what goes into the paid tier based on what people actually asked for.

## Phase 7: Paid tier (only once people use the free tool)

- Accounts (Supabase): log in, data synced across devices.
- Paid features (likely): no footer, custom branding/colors, saved customers and quote history, convert a quote to an invoice, payment link on the invoice, quote templates.
- Subscriptions through Lemon Squeezy or Stripe.
- **Checkpoint:** first 10 active users invited to upgrade.

## Phase 8: Expand to more trades

- Window cleaning, lawn care, junk removal, gutter cleaning, house cleaning: each gets a pricing config and its own landing pages.
- Shared code, separate search pages, one product.

---

## What "done" looks like for the first version (Phases 0–5)

A live free website where a pressure washer can, on their phone in under 2 minutes, enter a job, see a price, and send the customer a professional PDF quote, with search-friendly pages that can start bringing in visitors.

## Risks to keep in mind

- **Search traffic is slow.** New sites take weeks to months to rank, so community posting (Phase 6) matters more at first.
- **Pricing varies a lot by region.** Defaults must be easy to change, and should be presented as a starting point.
- **Community rules.** Some groups ban self-promotion; posting as "I made a free tool, feedback wanted" usually goes over better.
- **Free features must be good enough to share,** but the paid ones must be worth paying for. Phase 6 feedback decides that line.
