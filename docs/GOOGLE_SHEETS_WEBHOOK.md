# Google Sheets Webhook & API Destination Guide

Every **Schedule Your Site Inspection** form (`#site-visit-form`, present on all pages) and the **Newsletter Signup** form (`blog.html`) are pre-wired in `assets/js/site-shared.js` (`window.VSF_CONFIG.leadWebhook`) to stream leads directly into a **Google Sheet** (via Google Apps Script Web App) or **any custom REST API / Zapier / Make / n8n webhook**—with **zero backend server required**.

---

## Option A: Direct Google Sheet Destination (Free · 5-Minute Setup)

### Step 1 — Create Your Google Sheet & Open Apps Script
1. Create a new Google Sheet (e.g., **`Vishwas Sandalwood Farms — Website Leads`**).
2. In the top menu, click **Extensions → Apps Script**.
3. Delete any starter code in `Code.gs` and paste the complete script below:

```javascript
/**
 * ============================================================================
 * VISHWAS SANDALWOOD FARMS — GOOGLE SHEETS LEAD WEBHOOK (Apps Script)
 * Receives pure HTML/JS form submissions (Site Visits + Newsletter + UTMs/GCLID)
 * ============================================================================
 */
const SHEET_TAB_NAME = "Leads";
// Optional: set an email (e.g. "info@vishwassandalwoodfarms.com") for instant lead alerts, or leave ""
const NOTIFY_EMAIL = "";
// Optional: if you set leadWebhook.secretToken in assets/js/site-shared.js, set the same string here:
const SECRET_TOKEN = "";

const HEADERS = [
  "Timestamp (IST)",
  "Form Type",
  "Full Name",
  "Phone",
  "Preferred Visit Date",
  "Pickup Location",
  "Plot Configuration",
  "Email",
  "Source Page",
  "UTM Source",
  "UTM Medium",
  "UTM Campaign",
  "UTM Term",
  "GCLID",
  "Landing Page",
  "Referrer"
];

// Prevent Google Sheets from treating "+91..." phone numbers or leading symbols as formulas (#ERROR!)
function sanitizeCell(val) {
  if (val === null || val === undefined) return "";
  const str = String(val).trim();
  if (/^[=+\-@]/.test(str)) {
    return "'" + str;
  }
  return str;
}

function getOrCreateSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_TAB_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_TAB_NAME);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    const headerRange = sheet.getRange(1, 1, 1, HEADERS.length);
    headerRange
      .setBackground("#012D1D")
      .setFontColor("#FFDEA5")
      .setFontWeight("bold");
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

// Browser GET health-check endpoint
function doGet() {
  return jsonResponse({
    ok: true,
    service: "Vishwas Sandalwood Farms — Google Sheets Lead Webhook",
    sheet: SHEET_TAB_NAME
  });
}

// Form POST receiver (accepts text/plain JSON to avoid CORS OPTIONS preflight)
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    let data = {};
    if (e && e.postData && e.postData.contents) {
      data = JSON.parse(e.postData.contents);
    } else if (e && e.parameter) {
      data = e.parameter;
    }

    if (SECRET_TOKEN && data.secret_token !== SECRET_TOKEN) {
      return jsonResponse({ ok: false, error: "Unauthorized token" });
    }

    if (!data.phone && !data.email) {
      return jsonResponse({ ok: false, error: "Phone or email is required" });
    }

    const istNow = Utilities.formatDate(
      new Date(),
      "Asia/Kolkata",
      "dd-MM-yyyy hh:mm:ss a"
    );

    const sheet = getOrCreateSheet();
    sheet.appendRow([
      sanitizeCell(data.timestamp_ist || istNow),
      sanitizeCell(data.form_type || "site_visit"),
      sanitizeCell(data.full_name),
      sanitizeCell(data.phone),
      sanitizeCell(data.preferred_date),
      sanitizeCell(data.pickup_city),
      sanitizeCell(data.plot_configuration),
      sanitizeCell(data.email),
      sanitizeCell(data.page_url),
      sanitizeCell(data.utm_source),
      sanitizeCell(data.utm_medium),
      sanitizeCell(data.utm_campaign),
      sanitizeCell(data.utm_term),
      sanitizeCell(data.gclid),
      sanitizeCell(data.landing_page),
      sanitizeCell(data.referrer)
    ]);

    if (NOTIFY_EMAIL && (data.form_type || "site_visit") === "site_visit") {
      MailApp.sendEmail({
        to: NOTIFY_EMAIL,
        subject: "[New Site Visit Lead] " + (data.full_name || "Visitor") + " — " + (data.phone || ""),
        body:
          "New Site Inspection Request at Vishwas Sandalwood Farms:\n\n" +
          "Name: " + (data.full_name || "-") + "\n" +
          "Phone: " + (data.phone || "-") + "\n" +
          "Preferred Date: " + (data.preferred_date || "-") + "\n" +
          "Pickup City: " + (data.pickup_city || "-") + "\n" +
          "Plot Configuration: " + (data.plot_configuration || "-") + "\n" +
          "Page: " + (data.page_url || "-") + "\n" +
          "UTM Campaign: " + (data.utm_campaign || "-") + "\n" +
          "GCLID: " + (data.gclid || "-")
      });
    }

    return jsonResponse({ ok: true });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}
```

### Step 2 — Deploy as a Web App
1. Click **Deploy → New deployment** (top-right blue button).
2. Click the gear icon next to *Select type* and choose **Web app**.
3. Configure exact permissions:
   - **Description**: `Vishwas Farms Website Lead Webhook`
   - **Execute as**: **`Me`** *(your Google account)*
   - **Who has access**: **`Anyone`** *(required so website visitors can submit without logging into Google)*
4. Click **Deploy**, authorize spreadsheet access when prompted, and copy the **Web app URL** (`https://script.google.com/macros/s/AKfycb.../exec`).

### Step 3 — Configured in `assets/js/site-shared.js`
The active Web App `/exec` URL is configured in `window.VSF_CONFIG.leadWebhook.url`:

```javascript
  leadWebhook: {
    url: "https://script.google.com/macros/s/AKfycbxylxxKQz_Xxo4TrTCiYQ16AminEXfrwJ6mHOgYw-801Fpg7UzNzW59FxlelQP96tqY/exec",
    secretToken: "",
    contentType: "text/plain;charset=utf-8",
    timeoutMs: 12000
  }
```

> **Why `text/plain;charset=utf-8`?** Browsers send a CORS `OPTIONS` preflight request for `application/json`, which Google Apps Script rejects. Sending JSON inside `text/plain;charset=utf-8` bypasses preflight cleanly while Apps Script still parses `JSON.parse(e.postData.contents)`.

---

## Option B: Connect to a Custom CRM / REST API / Zapier / Make / n8n

If your IT team prefers posting directly to an internal CRM API, **Zapier Catch Hook**, **Make.com Webhook**, **n8n Webhook**, or **SheetDB / Sheety**:

1. Set `leadWebhook.url` in `assets/js/site-shared.js` to your API/webhook endpoint.
2. If your REST API strictly requires `Content-Type: application/json` (and handles CORS `OPTIONS`), change `contentType` to `"application/json"`.

### Outbound JSON Payload Schema

```json
{
  "timestamp_ist": "14/12/2026, 03:45:10 pm",
  "iso_timestamp": "2026-12-14T10:15:10.120Z",
  "form_type": "site_visit",
  "full_name": "Ramesh Kulkarni",
  "phone": "+91 9845012345",
  "email": "",
  "preferred_date": "2026-12-20",
  "pickup_city": "Bengaluru (North / Airport Highway)",
  "plot_configuration": "20 Guntas · Half Acre (21,780 sq ft)",
  "page_url": "https://vishwassandalwoodfarms.com/investment-plans",
  "page_path": "/investment-plans",
  "utm_source": "google",
  "utm_medium": "cpc",
  "utm_campaign": "sandalwood_farmland_blr",
  "utm_term": "managed sandalwood farmland",
  "utm_content": "",
  "gclid": "EAIaIQobChMI...",
  "landing_page": "https://vishwassandalwoodfarms.com/?utm_source=google&gclid=EAIaIQobChMI...",
  "referrer": "https://www.google.com/",
  "user_agent": "Mozilla/5.0 ..."
}
```

### Quick CLI Verification (`curl -L`)

```bash
curl -L -X POST "https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec" \
  -H "Content-Type: text/plain;charset=utf-8" \
  -d '{"form_type":"site_visit","full_name":"Test Lead","phone":"+91 9800000000","preferred_date":"2026-12-20","pickup_city":"Bengaluru (North / Airport Highway)","plot_configuration":"5.5 Guntas (6,000 sq ft)","page_url":"https://vishwassandalwoodfarms.com/"}'
```

### Google Tag Manager (`GTM-56Q37DTP`) Event Fired Automatically
Every successful submission also pushes a `dataLayer` event so Google Ads conversions can be triggered inside GTM without editing code:
- Site Visit Form → `event: "site_visit_lead_submitted"` (`plot_configuration`, `pickup_city`, `page_path`)
- Newsletter Form → `event: "newsletter_signup"`
