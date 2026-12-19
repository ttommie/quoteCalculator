# Testing QuoteTruck

## On your computer

| Command | What it does |
|---|---|
| `npm run dev` | Quick editing. Changes show instantly. Downloaded test quotes are also saved to `quote-pdf-test/`. The quote counter is off. |
| `npm start` | Builds the site and runs it exactly as it will be live, at http://localhost:8788, including the quote counter and the "page not found" page. |
| `npm test` | Runs the pricing and quote tests. |

Local stats (with `npm start` running): http://localhost:8788/api/stats?key=local
Local counts are kept in `.wrangler/` (not uploaded). Delete that folder to reset them.

## On your phone (same Wi-Fi as the computer)

1. On the computer, run `npm run phone`. It prints a "Network" address, such as `http://192.168.1.8:5173/`.
2. The first time, Windows may ask whether Node.js can use the network. Allow it on **private networks** only.
3. Open that address on your phone.

Phones only allow **Share** on https sites, so the Share button stays hidden here. It gets tested once the site is live. Everything else can be tested.

### Checklist

- [ ] Add a driveway, a house wash and a custom item. The total looks right.
- [ ] Change the condition and stories; tap the add-on checkboxes and the + / − buttons. Nothing jumps or is hard to tap.
- [ ] Open **Details** on the total bar, then hide it.
- [ ] **My prices**: change a rate, tap Done. The price updates.
- [ ] Close the browser tab, open the address again. The jobs and your price are still there.
- [ ] **Create quote**: enter your business details and add a logo from your photos.
- [ ] Enter a customer, tap **Download PDF**. Open the PDF: logo, lines and total are right, and it fits on one page.
- [ ] Tap **Copy as text**, paste it into a text message (don't send it).
- [ ] **Start over** asks first, then clears the quote. The next quote number goes up by one.
- [ ] Open the pricing guide and tap "Price a driveway now". The calculator opens with a driveway added.
- [ ] Rotate the phone sideways. Nothing is cut off.
