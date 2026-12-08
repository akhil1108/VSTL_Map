# Vishwas Sandalwood Farms — Official Website & Hybrid Chat System

Official multi-page website, interactive **Master Site Layout Plan** (`5200 × 4313` pan-and-zoom plot explorer), and hybrid **Live Farm Advisor (10:00 AM – 7:00 PM IST) + Mistral AI Concierge (7:00 PM – 10:00 AM IST)** server for **Vishwas Sandalwood Farms** (Macharajanahalli, Pavagada Taluk, Tumkur District, Karnataka).

---

## 1. Quick Start (Zero External Dependencies)

Requires **Python 3.10+** (uses Python standard library only: `http.server`, `sqlite3`, `urllib`, `threading`).

```bash
# 1. Optional: copy .env.example to .env and configure AGENT_PIN / MISTRAL_API_KEY
cp .env.example .env

# 2. Start the production-ready threaded HTTP + SSE server
python3 server.py
```

- **Public Website**: `http://localhost:8080/`
- **Live Farm Advisor Console**: `http://localhost:8080/agent` *(Default PIN: `2026` — override via `AGENT_PIN` in `.env`)*

---

## 2. Clean Extensionless URL Routes

`server.py` natively serves extensionless URLs and `301`-redirects any legacy `/*.html` paths:

| Route | Source File | Description |
| :--- | :--- | :--- |
| `/` | `index.html` | Homepage (Hero, 4 Plot Configurations, 7 Site Developments, Interactive Master Site Layout Plan, Testimonials, VIP Booking) |
| `/about` | `about.html` | Our Story, Mission & Vision, 5-Step Ownership Roadmap, Leadership, Bengaluru & Tumkur Locations |
| `/services` | `services.html` | Managed Farmland Services, On-Ground Civil & Agrarian Infrastructure, Plot & Clubhouse Privileges |
| `/investment-plans` | `investment-plans.html` | 5.5, 10, 20 & 40 Gunta Pricing Cards, Interactive Yield Calculator, 4-Scale Crop Projections, Interactive Site Map & Route Map |
| `/testimonials` | `testimonials.html` | 6 Landowner Video Stories, Verified Client Reviews, Interactive Site Layout Proof & Handover Document Checklist |
| `/blog` & `/blog-post?slug=...` | `blog.html` / `blog-post.html` | Investor's Journal (`assets/js/blog-data.js`) |
| `/agent` | `agent.html` | Built-in Live Chat & Lead Dossier Console for Farm Advisors |

*(Note: `gallery.html` is preserved in the repository with its navigation tab hidden per business configuration.)*

---

## 3. Key Directories & Configuration

- `assets/js/site-shared.js` — **Single source of truth** (`window.VSF_CONFIG`) for phone numbers, WhatsApp concierge link, email, office/farm addresses, social links, site-visit form submission, floating chat widget, and the shared **Interactive Pan-and-Zoom Site Layout Viewer** (`100%–600%` zoom).
- `assets/maps/` — High-resolution zoomable Master Site Layout Plan (`site-layout-plan-hd.webp`, `site-layout-plan-hd.jpg`, `site-layout-plan-preview.jpg`, and vector `site-layout-plan.pdf`).
- `assets/developments/` — On-site civil & agrarian development photography (internal concrete roads, weekend cottages, automated drip irrigation).
- `assets/landmarks/` — Regional connectivity & heritage corridor imagery.
- `server.py` — Threaded HTTP server, clean URL router, SQLite WAL lead/chat store (`chat_data.db`, auto-created at runtime), SSE real-time streams, and IST time-based human/Mistral routing.

---

## 4. Environment Variables (`.env`)

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `PORT` | `8080` | HTTP listening port |
| `AGENT_PIN` | `2026` | Passcode for `/agent` console (**change before public deployment**) |
| `TOKEN_SECRET` | *(random per boot)* | Set a fixed hex secret in production so agent sessions persist across restarts |
| `MISTRAL_API_KEY` | *(empty)* | Mistral La Plateforme API key for after-hours AI replies (falls back to grounded local concierge if unset) |
| `OPENROUTER_API_KEY` | *(empty)* | Optional OpenRouter API key alternative |
| `MISTRAL_MODEL` | `open-mistral-nemo` | Open-source Mistral model identifier |
| `BUSINESS_START_HOUR` | `10` | Start of human live-advisor window (`Asia/Kolkata`, 24h) |
| `BUSINESS_END_HOUR` | `19` | End of human live-advisor window (`Asia/Kolkata`, 24h) |
