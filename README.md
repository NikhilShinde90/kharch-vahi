# Kharch Vahi

**Kharch Vahi** is a mobile-first, offline-ready personal monthly expense tracker Progressive Web App (PWA) built with Indian Rupees (`₹`) and `en-IN` formatting.

**Live App:** https://nikhilshinde90.github.io/kharch-vahi/

---

## Features

- **Add & Delete Expenses:** Record expenses with amount (`₹`), description, category, and date—with form validation and delete confirmation.
- **Monthly Summary:** View monthly total spending, today’s spending, entry count, and daily average at a glance.
- **Monthly Budget Tracking:** Set or update a budget per month with a visual progress bar, percentage used, remaining balance, and over-budget alerts.
- **Category Breakdown:** See spending totals, entry counts, and share percentages across 10 built-in categories.
- **Month Switcher & Search:** Browse previous or upcoming months and filter entries instantly by description or category.
- **Smart Bank / UPI SMS Quick-Fill:** Paste an Indian bank or UPI SMS (or use Android **Share → Kharch Vahi**) to auto-fill amount, merchant, category, and date.
- **Dark Mode:** Warm light and dark themes with automatic system preference detection and saved toggle preference.
- **Private On-Device Storage & JSON Backup:** All data stays in `localStorage` on your device with one-tap JSON backup export and restore.
- **Offline PWA:** Works completely offline after opening once, via `sw.js` and `manifest.webmanifest`.

---

## Install on Android (Chrome)

1. Open **https://nikhilshinde90.github.io/kharch-vahi/** in Chrome on Android.
2. Tap the **Install** banner (or **⋮ Menu → Add to home screen → Install**; if WebAPK installation stalls on your device, choose **Create shortcut**).
3. Open it once while online so the Service Worker caches all assets for offline use.

> **Optional Android Automation (MacroDroid):** Set a *Notification Received* trigger (Google Pay, PhonePe, Paytm, or Messages) with action *Open Website* → `https://nikhilshinde90.github.io/kharch-vahi/?text={not_text}` to open Add Expense pre-filled automatically.

---

## Run Locally & Test

Requires Node.js (v20+):

```bash
npm start   # Serves the app at http://localhost:4873
npm test    # Runs unit & PWA manifest/asset tests
```

## Project Structure

- `index.html`, `styles.css` — Mobile-first UI shell and light/dark theme tokens
- `src/app.js` — Application state, DOM rendering, theme toggle, and modal flows
- `src/analytics.js` — Validation, monthly summaries, budget math, and search
- `src/formatters.js` — `en-IN` currency (`₹`), date formatting, and Devanagari numeral normalization
- `src/smsParser.js` — Indian bank/UPI SMS parser and URL pre-fill handler
- `src/storage.js` — `localStorage` persistence and JSON backup export/restore
- `manifest.webmanifest`, `sw.js`, `icons/` — Installable PWA & offline cache assets
- `tests/app.test.js` — Automated unit and PWA asset checks
