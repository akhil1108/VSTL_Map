# Vishwas Sandalwood Farms — Official Static Website (HTML & Vanilla JS)

Official pure static HTML and vanilla JavaScript multi-page website for **Vishwas Sandalwood Farms** (Macharajanahalli, Pavagada Taluk, Tumkur District, Karnataka), featuring the interactive **Master Site Layout Plan** (`5200 × 4313` pan-and-zoom plot explorer) and **Returns Calculator**.

---

## 1. Tech Stack

- **100% Static HTML5 + Vanilla JavaScript** (no backend server, no build step, no frameworks required)
- **Tailwind CSS CDN** with inline brand design tokens (`#012D1D`, `#1B4332`, `#775A19`, `#FFDEA5`, `#FBF9F6`)
- **Typography & Icons**: Playfair Display, Plus Jakarta Sans, Google Material Symbols Outlined
- **Analytics**: Google Tag Manager / Google Ads (`GTM-56Q37DTP`) integrated in `<head>` across all public pages

---

## 2. Local Preview & Static Hosting

Deploy directly to any static web server (Nginx, Apache/cPanel, Vercel, Netlify, Cloudflare Pages, AWS S3 + CloudFront).

For local preview with clean extensionless URLs (`/about`, `/services`, etc.):

```bash
npx serve .
```

- **Vercel / `serve`**: Handled automatically via `vercel.json` (`"cleanUrls": true`).
- **Nginx**: Add `try_files $uri $uri.html $uri/ =404;` to your `location /` block.
- **Apache / cPanel**: Enable `MultiViews` or rewrite extensionless paths to `$1.html`.

---

## 3. Pages & Routes

| Clean Route | File | Description |
| :--- | :--- | :--- |
| `/` | `index.html` | Homepage (Hero, 4 Plot Configurations, 7 Site Developments, Interactive Master Site Layout Plan, Video Testimonials, Site Visit Form) |
| `/about` | `about.html` | Our Story, Mission & Vision, 5-Step Ownership Roadmap, Leadership, Bengaluru & Tumkur Locations |
| `/services` | `services.html` | Managed Farmland Services, On-Ground Civil & Agrarian Infrastructure, Plot & Clubhouse Privileges |
| `/investment-plans` | `investment-plans.html` | 5.5, 10, 20 & 40 Gunta Pricing Cards, Interactive Yield Calculator, 4-Scale Crop Projections, Interactive Site Map & Route Map |
| `/testimonials` | `testimonials.html` | 6 Landowner Video Stories, Verified Client Reviews, Interactive Site Layout Proof & Handover Document Checklist |
| `/blog` & `/blog-post?slug=...` | `blog.html` / `blog-post.html` | Investor's Journal (`assets/js/blog-data.js`) |
| `/privacy-policy` | `privacy-policy.html` | Privacy Policy (India DPDP Act 2023 & Google Ads / GTM cookie disclosures) |
| `/terms-and-conditions` | `terms-and-conditions.html` | Terms & Conditions (website use, yield projection disclaimers & Karnataka Forest Act compliance) |

*(Note: `gallery.html` is preserved on disk with its navigation tab hidden per business configuration.)*

---

## 4. Key Directories & Configuration

- `assets/js/site-shared.js` — Central configuration (`window.VSF_CONFIG`) for phone numbers, WhatsApp inquiry links, email, office/farm addresses, social channels, **Google Sheets / API Lead Webhook (`window.VSF_CONFIG.leadWebhook`)**, mobile sticky CTA bar, and the **Interactive Pan-and-Zoom Site Layout Viewer** (`100%–600%` zoom).
- `docs/GOOGLE_SHEETS_WEBHOOK.md` — Copy-paste **Google Apps Script (`Code.gs`)**, 5-minute Web App deployment steps, and outbound JSON webhook schema (including persisted `gclid` & UTM ad attribution).
- `assets/js/blog-data.js` — Structured article content rendered by `blog.html` and `blog-post.html`.
- `assets/maps/` — High-resolution zoomable Master Site Layout Plan (`site-layout-plan-hd.webp`, `site-layout-plan-hd.jpg`, `site-layout-plan-preview.jpg`, and downloadable `site-layout-plan.pdf`).
- `assets/developments/` — On-site civil & agrarian development photography.
- `assets/landmarks/` — Regional connectivity & heritage corridor imagery.
