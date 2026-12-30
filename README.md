# Sang e Noor — Fine Jewellery

A complete, self-contained jewellery storefront with a private Owner Studio. Everything runs on a small zero-dependency Node.js server: no database, no build step, no `npm install`.

- **Storefront:** `http://sangenoor4173`
- **Owner Studio:** `http://sangenoor4173/admin`

The interface, content and admin messages are all in English.

---

## Quick start

**Requirements:** Node.js 18 or newer (the project was tested on Node 26). Nothing else is needed.

### Windows — one click

Double-click **`start.bat`**. It checks that Node.js is installed, starts the server and opens the clean address `http://sangenoor4173` in **Google Chrome** — even if Microsoft Edge is your Windows default browser. If Chrome is not installed, it opens in Microsoft Edge or your default browser. The same address and the direct `:4173` address work in both Chrome and Edge. Keep the black window open while you use the site; closing it stops the server. For the full shop with Owner Studio and saved forms, always use `start.bat` (the root `index.html` is the static GitHub Pages edition described below).

**Local site name:** `sangenoor4173` is a local nickname for this computer, set once in the Windows hosts file (`C:\Windows\System32\drivers\etc\hosts`) with this line:

```text
127.0.0.1    sangenoor4173
```

On this computer it is already set up. If you move the project to another Windows PC, open Notepad as Administrator, add that line to the hosts file, save, and then run `start.bat`. Without the hosts line, `http://sangenoor4173.localhost` also opens the site in Chrome and Edge — `start.bat` uses that name automatically as a fallback.

**Clean address and direct address:** the Node.js server always listens on port `4173`. For the clean address `http://sangenoor4173`, it also opens port `80` itself whenever that port is free, so XAMPP does not need to be running. If XAMPP Apache is already using port `80`, its `sangenoor4173` virtual host forwards to the Node.js server instead. If another program owns port `80`, both Chrome and Edge can still use the direct address `http://sangenoor4173:4173`; `start.bat` checks the port and opens whichever address works. To turn the built-in port-80 listener off, start with `$env:CLEAN_PORT='off'; node server.js`.

### Any operating system — terminal

```bash
cd "C:\Users\I C\Documents\Default Project\sangenoorofficial-jewellery"
node server.js
```

Then open `http://sangenoor4173` (or the direct `http://sangenoor4173:4173`) in Chrome or Edge, and add `/admin` for Owner Studio.

### Optional server settings

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `4173` | Port the website listens on. |
| `HOST` | `127.0.0.1` | Network interface. Keep `127.0.0.1` for local use only. |
| `ALLOWED_HOSTS` | _(empty)_ | Extra domain names or LAN IPs that may reach the server, separated by commas (for example `myshop.com,192.168.1.20`). Requests addressed to any other host name are refused with `403`. `sangenoor4173`, `sangenoor4173.localhost`, `localhost`, `127.x.x.x`, the configured `HOST` and `[::1]` are always accepted. |
| `CLEAN_PORT` | `80` | Clean-address port opened automatically by Node when `PORT` is `4173` and the port is free. Set `CLEAN_PORT=off` to disable it. If the port is already used (for example by XAMPP Apache), Node skips it silently. |

Example (PowerShell): `$env:PORT=8080; node server.js` then open `http://sangenoor4173:8080`.

> If you ever put the site online, serve it through HTTPS (for example a reverse proxy such as Caddy, Nginx or IIS with a free certificate) and add your domain to `ALLOWED_HOSTS`. The local setup itself is HTTP-only and meant for this computer.

---

## GitHub Pages (static storefront)

The project is ready to publish on GitHub Pages. The repository root now contains a complete static entry point that keeps the same Sang e Noor design, catalogue, filters, search, product modal, My Picks, reviews display, mobile preview and WhatsApp ordering:

- `index.html` — static storefront for GitHub Pages. It uses relative links, so it works at `https://<username>.github.io/<repo>/` and can even be opened straight from disk for an offline preview.
- `404.html` and `admin.html` — branded not-found page and a local-studio notice for the Owner Studio link.
- `catalog.js` / `catalog.json` — public catalogue snapshot generated from `data/catalog.json` (published pieces, categories, public settings and client reviews only).
- `uploads/` — copies of the public product and review photos used by that snapshot. Private custom-request photos (`cr-*`) are never copied.
- `.nojekyll` and `.github/workflows/pages.yml` — Pages configuration and automatic deployment workflow.
- `tools/build-pages.js` — regenerates the root Pages files and `uploads/` from the current live studio data.

### Publish on GitHub Pages

1. Create an empty repository on GitHub (for example `sang-e-noor`).
2. In this project folder, run:

   ```bash
   git init
   git branch -M main
   git add .
   git commit -m "Sang e Noor storefront"
   git remote add origin https://github.com/<username>/<repo>.git
   git push -u origin main
   ```

   `data/`, `public/uploads/` and `dist/` are ignored by `.gitignore`, so private customer data and the admin password hash are never pushed.

3. In the GitHub repository, open **Settings → Pages → Build and deployment** and choose **Source: GitHub Actions**. The included workflow runs `node tools/build-pages.js --out dist` and publishes only the static storefront files. You can also choose **Deploy from a branch → main → / (root)** because `index.html` and `.nojekyll` are already at the root.
4. Wait for the Pages workflow to finish, then open `https://<username>.github.io/<repo>/`.

### Refresh the Pages snapshot after editing the shop

The local server and GitHub Pages are separate. After adding or editing pieces, reviews or settings in Owner Studio, run:

```powershell
node tools/build-pages.js
# or: npm run pages:build
```

Then commit and push the updated root files (`index.html`, `404.html`, `admin.html`, `catalog.js`, `catalog.json`, `uploads/`). The workflow publishes the new snapshot automatically.

### What works on GitHub Pages

- Full public boutique: logo, fonts, CSS, product photos, collection cards, category filters, search, sorting, product modal, quantity stepper, My Picks, product enquiry prefill, reviews, social links, floating WhatsApp button, mobile menu and Mobile view.
- WhatsApp order button prepares the product photo exactly as on the local site (clipboard where the browser allows it, plus a Downloads copy) and opens the chat with the full order text.
- Contact, review and custom-piece forms still validate in the browser. Because static hosting cannot save to a server, they open a WhatsApp chat draft with the completed details pre-filled; review and custom-piece reference photos are saved to Downloads so they can be attached in WhatsApp before sending.

### What stays on the local studio computer

GitHub Pages is static hosting and cannot run `server.js`, so these private/local features deliberately remain available only through `start.bat`:

- **Owner Studio** (`/admin`): sign-in, adding or editing pieces and categories, uploading photos, settings and security switches. The Pages `admin.html` page explains this and never shows any password.
- **Saved form submissions:** inquiries, client reviews and custom-piece requests are stored in `data/catalog.json` on the local server; on Pages they become WhatsApp drafts instead.
- **Private reference photos:** custom-piece photos (`cr-*`) stay on the studio computer and are never published.

---

## Owner Studio (`/admin`)

### First login

1. Open `http://sangenoor4173/admin` (or `http://sangenoor4173:4173/admin` if another program is using port 80).
2. Enter the admin password: `sangenoor6july`
3. You can change it any time from **Settings → Change admin password**. A new password needs at least 8 characters, including a letter and a number (while the **Strong password rule** security switch is on).

The login screen and settings page intentionally do **not** show password hints or reminders — this README is the only place the admin password is documented.

**Good to know**

- Owner Studio is locked to **this computer**: `/admin` and every owner API only answer requests from `127.0.0.1` / `::1`. Other devices on the same Wi-Fi see the storefront, never the login page. To manage the shop from another device on purpose, start the server with `$env:HOST='0.0.0.0'; $env:ALLOW_REMOTE_ADMIN='1'; node server.js` — do this only on a network you trust.
- The login page loads every file from the local server (fonts, styles, scripts and images are all stored inside the project), so it works with no internet connection.
- A successful session lasts at most 12 hours, and signs out automatically after **30 minutes without activity**. Closing Chrome also ends the browser session. Changing the password signs out every other device/browser (while **Sign out other devices on password change** is on).
- Wrong passwords are slowed down by a short pause. After **5 incorrect attempts** from the same address, login is paused for 10 minutes; repeat lockouts double the wait (20, 40, then 80 minutes). The sign-in message tells you how many attempts are left, and a surge of failures across many addresses pauses every address temporarily (while **Login lockout** is on).
- **Forgot your password?** Stop the server, delete `data\auth.json`, then start the server again. The admin password returns to `sangenoor6july`; your pieces, photos and inquiries are untouched.
- To sign out of a lost device as well, also delete `data\.secret` while the server is stopped. This invalidates all existing login sessions.

### What you can manage

| Area | What it does |
| --- | --- |
| **Overview** | At-a-glance stats, the latest pieces, recent inquiries, latest custom requests, latest client reviews, quick actions and a one-click **Clear demo pieces** button. |
| **Collection** | Add, edit, publish/draft, feature and delete pieces. Search by name/SKU and filter by category, status or demo pieces. |
| **Photos** | Add up to 8 photos per piece (JPG, PNG, WebP or AVIF, up to 8 MB each). Large photos are resized to 1600 px and compressed in the browser before upload. Choose any photo as the cover and add optional alt text. |
| **Piece details** | Name, category, price (PKR), optional compare-at price, description, specification lines, badge (`New`, `Bestseller`, `Bridal`, `Limited`), availability (`In stock`, `Made to order`, `Sold out`), SKU (generated automatically if left empty), publish and featured switches. |
| **Categories** | Add, rename, re-describe and delete categories. A category that still contains pieces cannot be deleted until those pieces are moved or deleted. |
| **Inquiries** | Every message from the website contact form. Filter by All / New / Handled, mark as handled or new, reply by WhatsApp or email, and delete. Product enquiries also show the piece name and the customer's message includes quantity and total. |
| **Reviews** | Every client review posted on the website. Filter by All / With photo / Text only, open any shared photo, and delete a review (its photo is removed from disk too). Newest reviews appear first. |
| **Custom Requests** | Every custom piece request sent with one or more reference photos: the photos, jewellery type, design style, occasion, needed by, size / measurements, engraving, full description and contact details. If a client chose **Something else** or **Other**, the text they typed is shown as the final jewellery type / design style / occasion. Filter by All / New / Handled, mark as new or handled, reply by WhatsApp, email or phone, and delete a request (all its reference photos are removed too). |
| **Settings** | Brand name, tagline, announcement bar, homepage hero text, hero / bridal / story photos and alt text, WhatsApp number, WhatsApp group link, phone, email, Instagram username, Facebook page link, TikTok profile link, address and visiting hours. Section photos upload and go live immediately, without pressing Save changes. Empty optional contact fields and links are hidden on the website. Social links must be full `https://` links on the correct platform domain. |
| **Security** | Change the admin password from the Settings page, and switch any of the nine **Security protections** on or off (see the table below). All switches are on by default and every change is enforced by the server immediately after **Save changes**. |

### About the starter content

A fresh install ships with **12 demo pieces** across **5 categories** and **3 sample client reviews** so the website looks complete straight away. When you are ready to launch with only your own pieces, use **Clear demo pieces** on the Overview page. Demo pieces are clearly marked in the Studio, and pieces you add yourself are never touched by that button. You can delete the sample reviews from **Reviews** at any time; no demo custom requests are created.

---

## Storefront highlights

- **Elegant, fully English boutique design** with locally bundled fonts and images — the site works without an internet connection. The Sang e Noor logo (`public/images/brand/logo.png`) appears in the header, footer, Owner Studio and browser tab icon.
- **Shop by category, badge or availability**, search by name or SKU, and filter with one tap.
- **Quick view / View & Order** on every product card.
- **Product modal with live ordering math:** price per piece, a quantity stepper (1–99), and a live total that updates instantly when the quantity changes. If a piece has a compare-at price it is shown beside the price.
- **Order this piece:** closes the modal and scrolls to the contact form, pre-fills a message with the piece name, SKU, quantity, price per piece and total price, and attaches the piece to the enquiry. Submitting sends it to the Studio's **Inquiries** inbox.
- **WhatsApp button in the modal:** when a WhatsApp number is set in Settings, opens a chat pre-filled with the same piece, quantity and total at the currently selected quantity. WhatsApp click-to-chat links can only carry text, never image attachments, so the storefront also prepares the product photo: it saves a copy to the browser's Downloads folder (named `Sang-e-Noor-<SKU>.jpg`) and copies it to the clipboard where the browser allows. A short note under the buttons tells the client to press Ctrl+V or attach the saved photo in WhatsApp before sending.
- **Social icons:** WhatsApp (opens a chat with the studio's WhatsApp number), WhatsApp group (opens the group invite), Instagram, Facebook and TikTok appear with their icons in the contact section and footer, and a floating WhatsApp icon sits at the bottom-left of the site. Every icon opens the matching chat or page directly in a new tab. The starter settings already include the studio's real links; edit or clear any of them under **Settings → Contact details** (the floating WhatsApp icon hides automatically if the WhatsApp number is cleared).
- **Sold-out pieces:** quantity controls and ordering are disabled and the button reads "Sold out".
- **My Picks:** customers can save favourite pieces in the current browser; the picks drawer lets them send one combined enquiry for all saved pieces or open any piece.
- **Mobile view:** the "Mobile view" button in the top header opens a live phone-sized preview of the storefront on top of the page. It works on desktop and on narrow phone screens; the preview is fully interactive (scrolling, filters, product modal) and closes with the button labelled "Desktop view" or "Close preview" (or `Esc`).
- **Custom Piece Studio:** a dedicated full-width **Custom Piece** section lets a client choose every detail for a custom design — jewellery type, design style, occasion, needed by, size / measurements and engraving — upload one or more reference photos (required — 1 to 6 photos, JPG, PNG, WebP or AVIF, up to 8 MB each) and share their name, a phone / WhatsApp number or email and a description of the piece. Choosing **Something else** (jewellery type) or **Other** (design style / occasion) opens a search-style box where the client types their own answer. Requests are saved privately for the Studio's **Custom Requests** inbox and are not exposed in the public catalog. Large photos are resized to 1500 px and compressed in the browser before upload.
- **Client Reviews:** a public **Client Reviews** section below the contact area shows the average rating, a star breakdown and review cards (with an optional client photo). Anyone can post a review with their name, optional city, a 1–5 star rating and their words, with or without a photo. New reviews appear live right after posting, and the form resets for the next review. All wording and error messages are in English.
- **Contact form:** requires a name, a message and either a phone number or email; submitting creates an inquiry in the Studio.
- **Accessibility & polish:** keyboard-friendly dialogs/drawers with focus return and `Esc` support, visible focus outlines, reduced-motion support, custom 404 page and toast notifications.

---

## Where your data lives

Everything is stored locally inside the project folder:

| Path | Contents |
| --- | --- |
| `data/catalog.json` | Products, categories, settings, inquiries, client reviews and custom requests. Created automatically on first run. |
| `data/auth.json` | Admin password hash/salt, auth version and the list of active signed-in sessions. Created automatically. |
| `data/.secret` | Random secret used to sign session cookies. Created automatically. Keep it private. |
| `data/backups/` | Automatic safety copies: `catalog-latest.json` (the last good catalog, updated before every save), hourly `catalog-YYYYMMDD-HHMMSS.json` snapshots (last 96 kept) and `auth-latest.json` (a mirror of the current password/session record). Created automatically. |
| `public/uploads/` | Uploaded photos: product and setting images (`up-*.jpg`), review photos (`rv-*.jpg`) and custom request reference photos (`cr-*.jpg`). |

**Automatic backups:** every time the server saves, it first copies the last good `data/catalog.json` to `data/backups/catalog-latest.json`, so a power cut or damaged file can never wipe the shop. The sign-in record is mirrored to `data/backups/auth-latest.json` after every save, so restoring it never brings back an old password or a signed-out session. If `data/catalog.json` or `data/auth.json` is ever damaged, the server restores the newest valid safety copy by itself on the next request and logs a short notice in the server window. No visitor sees an error page. All data files and safety copies are written to a temporary file first, flushed to disk and then swapped into place.

**Manual backup (recommended once a month):** stop the server, copy the whole `data/` folder (including `data/backups/` and `data/.secret`) and `public/uploads/` to a USB drive or cloud folder. To restore on a new computer, copy the project folder and put those `data/` and `public/uploads/` folders back in place, then start the server.

**Start fresh:** stop the server, delete `data/catalog.json` (and any `up-*`, `rv-*` or `cr-*` files in `public/uploads/` you no longer need), then start the server again. The 12 starter pieces, 5 categories, 3 sample client reviews, empty inquiries / custom requests and default settings (with all security switches on) are recreated. Deleting `data/auth.json` resets the admin password to `sangenoor6july`. Deleting `data/.secret` signs out all sessions. If you start completely fresh, delete `data/backups/` as well so old copies of your previous catalog are not left behind.

### Keeping the website safe for years

- Keep `data/` private. It holds customer messages and the password hash — never upload it to a public web folder or share it. Only `public/` is visible to visitors.
- Custom piece reference photos (`cr-*.jpg`) are served only to a signed-in owner; visitors get a `404` even if they guess the link. Review photos (`rv-*`) and product photos are public by design.
- Keep the computer's clock, disk and Windows updates healthy, and update Node.js to the current LTS release once a year. The project uses only built-in Node modules, so no `npm install` or dependency updates are ever needed.
- Keep the server on `127.0.0.1` unless you deliberately put it behind HTTPS. If you do, set `ALLOWED_HOSTS` to your domain.
- To make the shop available every day without remembering to double-click, put a shortcut to `start.bat` in your Windows Startup folder (`Win + R`, type `shell:startup`). The server only runs while that window is open; the automatic backups protect the data even if the computer restarts.

---

## Project structure

```text
sangenoorofficial-jewellery/
├─ server.js              Zero-dependency Node.js HTTP server + JSON API (ports 4173 and, when free, 80)
├─ start.bat              Windows launcher (checks Node.js, starts server, opens Google Chrome or Edge)
├─ package.json           Project metadata and start/Pages scripts
├─ index.html             GitHub Pages / offline static storefront entry (generated)
├─ 404.html               GitHub Pages not-found page (generated)
├─ admin.html             GitHub Pages local-studio notice (generated)
├─ catalog.js             Public catalogue snapshot for the static storefront (generated)
├─ catalog.json           Same public catalogue snapshot as plain JSON (generated)
├─ uploads/               Copies of public product/review photos used by the Pages snapshot
├─ .nojekyll              Tells GitHub Pages to publish the files as-is
├─ .github/workflows/
│  └─ pages.yml           Automatic GitHub Pages deployment workflow
├─ tools/
│  └─ build-pages.js      Rebuilds the root Pages snapshot; --out <dir> packs a clean deploy folder
├─ lib/
│  ├─ store.js            Catalog/settings seed data, safe atomic writes, backups + recovery
│  ├─ auth.js             Password hashing, server-side sessions, idle timeout, login lockout/throttle, auth backups
│  ├─ open-browser.js     Waits for the server, then opens the site in the selected browser
│  └─ pick-url.js         Picks the clean local address, or the direct port 4173 fallback, for start.bat
├─ data/                  Runtime JSON data (created automatically; .gitkeep, ignored by git)
│  └─ backups/            Automatic safety copies of catalog + auth (never served publicly)
├─ public/
│  ├─ index.html          Storefront page served by the local Node server
│  ├─ admin.html          Owner Studio page
│  ├─ 404.html            Custom not-found page
│  ├─ favicon.png         Browser tab icon (Sang e Noor logo)
│  ├─ apple-touch-icon.png
│  ├─ css/                styles.css, admin.css, fonts.css
│  ├─ js/                 app.js (storefront), admin.js (Owner Studio)
│  ├─ fonts/              Bundled web fonts (offline-ready)
│  ├─ images/             Bundled logo, editorial and demo product photos
│  └─ uploads/            Photos uploaded through the Studio, reviews and custom requests (ignored by git)
└─ README.md
```

---

## API overview (for reference)

All API responses are JSON. Admin endpoints require the `zn_admin` session cookie created by login. `/admin`, `/js/admin.js`, `/css/admin.css`, `/api/auth/*` and `/api/admin/*` only answer requests from this computer (`127.0.0.1` / `::1`) unless remote owner access is explicitly enabled with `ALLOW_REMOTE_ADMIN=1`.

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/catalog` | Public | Published pieces, categories, public settings, product counts and public client reviews. |
| `POST` | `/api/contact` | Public | Submit a contact/product inquiry (rate-limited). |
| `POST` | `/api/reviews` | Public | Post a client review (`name`, optional `city`, `rating` 1–5, `text`, optional `image`) (rate-limited). |
| `POST` | `/api/custom-requests` | Public | Send a custom piece request (`name`, `phone` or `email`, `pieceType` (or `pieceType` = `Something else` + `pieceTypeOther`), optional `style` (or `Other` + `styleOther`) / `occasion` (or `Other` + `occasionOther`) / `neededBy` / `size` / `engraving`, `details`, required `images` array of 1–6 photos; the old single `image` field is still accepted) (rate-limited). |
| `GET` | `/api/auth/status` | Owner computer | Whether the current session is signed in. |
| `POST` | `/api/auth/login` | Owner computer | Sign in (slowed down and locked out after failed attempts). |
| `POST` | `/api/auth/logout` | Owner computer | Sign out: removes the session on the server and clears the session cookie. |
| `GET` | `/api/admin/overview` | Owner | Products, categories, settings, inquiries, reviews, custom requests and stats. |
| `POST` | `/api/admin/products` | Owner | Create a piece. |
| `PUT` | `/api/admin/products/:id` | Owner | Update a piece. |
| `DELETE` | `/api/admin/products/:id` | Owner | Delete a piece and any uploads no longer used. |
| `POST` | `/api/admin/demo-clear` | Owner | Remove all demo pieces and demo-only categories. |
| `POST` | `/api/admin/categories` | Owner | Create a category. |
| `PUT` | `/api/admin/categories/:id` | Owner | Rename/update a category. |
| `DELETE` | `/api/admin/categories/:id` | Owner | Delete an empty category. |
| `PATCH` | `/api/admin/inquiries/:id` | Owner | Mark an inquiry `new` or `handled`. |
| `DELETE` | `/api/admin/inquiries/:id` | Owner | Delete an inquiry. |
| `DELETE` | `/api/admin/reviews/:id` | Owner | Delete a client review and its uploaded photo if present. |
| `PATCH` | `/api/admin/requests/:id` | Owner | Mark a custom request `new` or `handled`. |
| `DELETE` | `/api/admin/requests/:id` | Owner | Delete a custom request and all its reference photos. |
| `PUT` | `/api/admin/settings` | Owner | Update storefront settings (including the `security` switch object). |
| `POST` | `/api/admin/upload` | Owner | Upload a processed image (returned as a `/uploads/...` URL). |
| `POST` | `/api/admin/password` | Owner | Change the admin password. |

---

## Security protections

Every protection below is **on by default**. Each one appears as a switch in **Owner Studio → Settings → Security protections**; turning a switch off is saved in `data/catalog.json` (`settings.security`) and the server stops enforcing that protection immediately after **Save changes**. Switching a protection off is not recommended — it exists only so the owner can disable a rule that is genuinely blocking a task.

| Switch (Settings → Security protections) | Default | What the server does while it is on |
| --- | --- | --- |
| **Browser security headers** | On | Sends `Content-Security-Policy` (with `frame-ancestors 'self'`), `X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, `Cross-Origin-Resource-Policy`, `X-Permitted-Cross-Domain-Policies` and `Origin-Agent-Cluster` on pages and API responses, plus `Strict-Transport-Security` when served over HTTPS and `noindex` on the Owner Studio and API. |
| **Strict origin check** | On | Rejects state-changing requests (contact, reviews, custom requests, login, admin actions) whose `Origin` does not match the site or whose `Sec-Fetch-Site` is `cross-site`. |
| **Block hacking probes** | On | Returns `400 Bad request` for URLs or headers containing folder traversal, null bytes, script-injection, SQL-injection or command-injection patterns. |
| **Login lockout** | On | Slows each wrong password by 350 ms. After 5 wrong admin passwords from the same address, sign-in is paused for 10 minutes (`429` with `Retry-After`); repeat lockouts double the wait (20, 40, then 80 minutes). 30 failures across all addresses inside 10 minutes pause every address until the window clears. |
| **Public form rate limits** | On | Limits each address to 12 contact enquiries, 8 reviews and 8 custom piece requests per 10 minutes. |
| **Honeypot spam trap** | On | The public forms include a hidden `website` field. If a bot fills it, the request receives a normal success reply but nothing is saved. |
| **Image content check** | On | Verifies the real file signature (magic bytes) of every uploaded JPG / PNG / WebP / AVIF on the server, for admin uploads, review photos and custom request photos. Size limits always apply. |
| **Strong password rule** | On | A new admin password needs 8–120 plain keyboard characters, including at least one letter and one number. |
| **Sign out other devices on password change** | On | Changing the admin password invalidates every other signed-in browser/device. |

Additional protections that are always on (not controlled by a switch):

- **Host check (DNS-rebinding guard):** only requests addressed to `sangenoor4173`, `sangenoor4173.localhost`, `localhost`, `127.x.x.x`, `[::1]`, the configured `HOST` or a name in `ALLOWED_HOSTS` are answered. A hacker page that tries to disguise itself as this server gets `403`.
- **Owner-only local access:** Owner Studio pages, its scripts/styles and every auth/admin API are refused (`403`) for any request whose network address is not loopback, even on a shared Wi-Fi. The storefront and public APIs stay available. Remote owner access exists only as an explicit `ALLOW_REMOTE_ADMIN=1` opt-in.
- **Server-side sessions:** every sign-in creates a random session id that is stored in `data/auth.json` (never the raw cookie), expires after 12 hours or after 30 minutes without owner activity, and is checked on every admin request. Signing out deletes the session on the server immediately, so even a copied cookie stops working. At most 25 sessions are kept; the oldest are dropped first.
- **Hardened session cookie:** the `zn_admin` cookie is `HttpOnly`, `SameSite=Strict`, `Path=/`, `Secure` when served over HTTPS, and has no `Max-Age`/`Expires` so Chrome drops it when the browser closes. Tampering with the signed token is rejected.
- **Password safety:** passwords are stored as salted `scrypt` hashes, never plain text, and compared in constant time. The owner page never contains the password or any hint about it.
- **Static file whitelist:** the server only serves real website files (HTML, CSS, JS, fonts and images) from `public/`. Dotfiles, symlinks leading outside `public/`, source files, data files, backups and unknown file types all return `404`. Uploads must be image extensions, and custom request reference photos (`cr-*`) require the owner session.
- **Safe frontend rendering:** all dynamic text is HTML-escaped, and every image/link URL is checked against an allow-list before it is placed in the page, so tampered data cannot inject scripts or point at another site. External links use `rel="noopener noreferrer"`.
- **No data leaks:** security switches, inquiries, custom requests and their photos are never included in `/api/catalog`. Error messages shown to visitors are short and generic; internal error details only appear in the server window.
- **Upload hygiene:** photos are resized/compressed and size-limited in the browser, then size-limited and signature-checked again on the server. Reviews (500), custom requests (500) and inquiries (2,000) are capped — when a list is full the oldest entry and its photos are removed — so storage stays bounded for years. Orphaned upload files are cleaned at startup and whenever images are deleted.
- **Request hygiene:** request bodies are size-limited and JSON-only; suspicious input is rejected; slow or oversized connections are timed out; JSON and admin pages send `Cache-Control: no-store`; rate-limit tables are pruned so memory stays small over long uptimes.
- **Data durability:** atomic file writes with disk flush, rolling automatic backups and self-healing recovery for `data/catalog.json` and `data/auth.json` (see **Where your data lives**).

---

## Troubleshooting

| Problem | What to try |
| --- | --- |
| `start.bat` closes immediately | Install Node.js from https://nodejs.org and run `start.bat` again, or run `node server.js` in a terminal to see the error. |
| Website opens in Edge instead of Chrome | Both browsers work. `start.bat` opens Google Chrome when it is installed; to use Microsoft Edge, open `http://sangenoor4173` (or `http://sangenoor4173:4173`) in Edge while the black `start.bat` window is open. To install Chrome, use https://www.google.com/chrome. |
| Chrome or Edge says the site cannot be reached | Start the site with `start.bat` and keep its black window open; the server stops when that window closes. Then open `http://sangenoor4173` in Chrome or Edge. The server listens on port 80 itself when that port is free, so XAMPP is not required. If port 80 is owned by another program, use `http://sangenoor4173:4173`. The root `index.html` is the static GitHub Pages edition and can also be opened directly for a read-only preview, but saved forms and Owner Studio need `start.bat`. |
| `sangenoor4173` does not open | Make sure `start.bat` is still running. If another program already owns port 80, use the direct address `http://sangenoor4173:4173`; `start.bat` picks the working address automatically. If the hosts line `127.0.0.1 sangenoor4173` is missing, use `http://sangenoor4173.localhost` or add the line as Administrator. Either Chrome or Edge works with both addresses. On this PC the optional XAMPP Apache proxy lives in `C:\xampp\apache\conf\extra\httpd-vhosts.conf`. |
| Port already in use | Another copy of the server is probably running, or another program is using port 4173 (the Node.js port) or port 80 (the clean address). Close it, or start with a different port: `$env:PORT=4174; node server.js` then open `http://sangenoor4173:4174` (the automatic port-80 listener turns off when `PORT` is not `4173`). |
| Login does not work | Check Caps Lock; open `http://sangenoor4173/admin` (or `http://sangenoor4173:4173/admin`) on this computer (Owner Studio does not open from another device by default and does not run on GitHub Pages); wait for the lockout (10 minutes, doubling on repeat lockouts) if there were 5 wrong attempts, or turn **Login lockout** off in Settings if you are already signed in elsewhere; stop the server, delete `data\auth.json` and restart to restore `sangenoor6july`. After 30 idle minutes the session signs out on purpose — simply sign in again. |
| Forgot the admin password | Stop the server, delete `data\auth.json`, start the server again and log in with `sangenoor6july`. |
| A public form says "Too many requests" | That address hit the **Public form rate limits** — wait 10 minutes or turn the switch off in Settings. |
| A form submission was silently ignored | The hidden honeypot field was filled (usually a bot). Leave the hidden "Leave this field empty" field empty, or turn **Honeypot spam trap** off in Settings. |
| Changes not showing on the website | Hard-refresh the storefront (`Ctrl + F5`). If you edited a piece or settings text, make sure you pressed **Save**. |
| A section photo change did not need saving | Section photos in Settings upload and go live immediately — that is expected. |
| Mobile view preview is blank | Make sure you opened the local site through `http://sangenoor4173` (or `http://sangenoor4173:4173`) and that only one server instance is running. The static root `index.html` also supports Mobile view on GitHub Pages. |
| Want to start over with demo content | Stop the server, delete `data\catalog.json`, `data\backups` and the `up-*`, `rv-*` and `cr-*` files in `public\uploads`, then restart. |
| The server window says the catalog or sign-in file was damaged | Nothing to do — the server restored the newest safety copy from `data\backups\` automatically. If it says no backup could be restored, copy your latest manual backup of `data\` back into place (or delete `data\catalog.json` / `data\auth.json` to start fresh). |
| A page returns "This server only accepts requests addressed to its own address" | You opened the site through a different host name or IP. Use `http://sangenoor4173` (or `http://sangenoor4173:4173`), or add that host name to `ALLOWED_HOSTS` before starting the server. |
| A custom request photo link shows "Not found" | That is expected for visitors. Reference photos are private; open them from the signed-in Owner Studio. |

---

## Tech notes

- **Runtime:** Node.js 18+ using only built-in modules (`http`, `fs`, `path`, `crypto`). Install the current Node.js LTS release and update it about once a year.
- **Dependencies:** none — no `npm install` required, so there are no third-party packages to patch or break.
- **Data format:** plain JSON files with atomic writes and automatic backups; easy to copy, inspect or restore without a database server.
- **Brand:** Sang e Noor — Fine Jewellery.
