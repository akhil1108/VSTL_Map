/**
 * ============================================================================
 * VISHWAS SANDALWOOD FARMS — CENTRAL SITE CONFIGURATION & SHARED BEHAVIORS
 * Edit phone numbers, email, addresses, and social URLs in ONE place below.
 * ============================================================================
 */
window.VSF_CONFIG = {
  companyLegalName: "Vishwas Sandalwood Farms",
  companyEstYear: 2023,
  farmBrandName: "Vishwas Sandalwood Farms",
  farmEstYear: 2023,
  founderName: "Mr. Vishwa N.",

  // Primary phone displayed across header, CTA bands, footer, and sticky bar
  primaryPhoneDisplay: "+91 93647 71345",
  primaryPhoneTel: "9364771345",
  whatsappNumber: "919364771345",
  whatsappDefaultMessage:
    "Hello, I am interested in Vishwas Sandalwood Farms in Tumkur. Could you please share more details and available plot options?",

  // Additional phone numbers listed on the legacy website (enable/swap as confirmed)
  alternatePhones: [
    { label: "Sales Line 1", display: "+91 93537 94637", tel: "9353794637", active: false },
    { label: "Sales Line 2", display: "+91 97311 90438", tel: "9731190438", active: false },
    { label: "Bengaluru Landline 1", display: "080-4370 0451", tel: "08043700451", active: false },
    { label: "Bengaluru Landline 2", display: "080-6519 0190", tel: "08065190190", active: false },
    { label: "Toll-Free", display: "1800-202-6292", tel: "18002026292", active: false }
  ],

  email: "info@vishwassandalwoodfarms.com",

  farmAddress:
    "Macharajanahalli Village, Kasaba Hobli, Pavagada Taluk, Tumkur District, Karnataka – 561202",
  farmMapsUrl:
    "https://www.google.com/maps/search/?api=1&query=Macharajanahalli+Pavagada+Taluk+Tumkur+Karnataka+561202",

  cityOfficeAddress:
    '5th Floor, Chowriappa Complex, 41, "B" Wing, Lavelle Road, Bengaluru, Karnataka 560001',
  cityOfficeMapsUrl:
    "https://www.google.com/maps/search/?api=1&query=Chowriappa+Complex+41+B+Wing+Lavelle+Road+Bengaluru+560001",

  social: {
    instagram: "https://www.instagram.com/vishwas_sandalwood_projects/",
    youtube: "https://www.youtube.com/@VishwasSandalwoodFarm",
    linkedin: "https://www.linkedin.com/company/vishwas-sandalwood-projects",
    facebook: "https://www.facebook.com/vishwassandalwoodprojects/"
  }
};

(function () {
  const cfg = window.VSF_CONFIG;

  // 1. Sync any data-vsf-* elements if config numbers/emails are edited
  function syncConfigBindings() {
    const waHref = `https://wa.me/${cfg.whatsappNumber}?text=${encodeURIComponent(cfg.whatsappDefaultMessage)}`;
    document.querySelectorAll("[data-vsf-phone]").forEach((el) => {
      el.textContent = cfg.primaryPhoneDisplay;
      if (el.tagName === "A") el.href = `tel:${cfg.primaryPhoneTel}`;
    });
    document.querySelectorAll("[data-vsf-call]").forEach((el) => {
      el.href = `tel:${cfg.primaryPhoneTel}`;
    });
    document.querySelectorAll("[data-vsf-wa]").forEach((el) => {
      el.href = waHref;
    });
    document.querySelectorAll("[data-vsf-email]").forEach((el) => {
      el.textContent = cfg.email;
      if (el.tagName === "A") el.href = `mailto:${cfg.email}`;
    });
  }

  // 2. Pre-select plot size in #site-visit-form from ?plan=starter|quarter|half|acre and wire submission
  function initSiteVisitForm() {
    const form = document.getElementById("site-visit-form");
    if (!form) return;

    const params = new URLSearchParams(window.location.search);
    const planParam = (params.get("plan") || "").toLowerCase();
    if (planParam) {
      const radios = form.querySelectorAll('input[name="plot-size"]');
      radios.forEach((r) => {
        const val = (r.value || r.parentElement.textContent || "").toLowerCase();
        if (
          ((planParam === "starter" || planParam === "5.5") && val.includes("5.5")) ||
          ((planParam === "quarter" || planParam === "10") && val.includes("10 gunta")) ||
          ((planParam === "half" || planParam === "20") && val.includes("20 gunta")) ||
          ((planParam === "acre" || planParam === "40" || planParam === "custom") && val.includes("40 gunta"))
        ) {
          r.checked = true;
        }
      });
    }

    if (form.dataset.vsfBound === "1") return;
    form.dataset.vsfBound = "1";

    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      const inputs = form.querySelectorAll("input, select");
      let visitor_name = "";
      let visitor_phone = "";
      let visit_date = "";
      let pickup = "";
      let plot_interest = "5.5 Guntas (6,000 sq ft)";

      inputs.forEach((inp) => {
        if (inp.type === "text" && !visitor_name) visitor_name = inp.value.trim();
        else if (inp.type === "tel" && !visitor_phone) visitor_phone = inp.value.trim();
        else if (inp.type === "date") visit_date = inp.value;
        else if (inp.tagName === "SELECT") pickup = inp.value;
        else if (inp.type === "radio" && inp.name === "plot-size" && inp.checked) {
          plot_interest = (inp.value || inp.parentElement.textContent || "").trim();
        }
      });

      const msgEl = document.getElementById("visit-success-msg");
      if (msgEl) msgEl.classList.remove("hidden");

      try {
        const sid = localStorage.getItem("vsf_chat_session_id") || "";
        const leadRes = await fetch("/api/chat/lead", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ session_id: sid, visitor_name, visitor_phone, plot_interest })
        });
        if (leadRes.ok) {
          const leadData = await leadRes.json();
          if (leadData && leadData.id) {
            localStorage.setItem("vsf_chat_session_id", leadData.id);
            await fetch("/api/chat/message", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                session_id: leadData.id,
                content: `[Site Visit Booking] Name: ${visitor_name}, Phone: ${visitor_phone}, Date: ${visit_date || "Flexible"}, Pickup: ${pickup || "Bengaluru"}, Plot: ${plot_interest}`
              })
            });
          }
        }
      } catch (_) {}
    });
  }

  // 3. Inject Mobile Sticky CTA Bar ("Book Site Visit" + Call button)
  function injectMobileStickyBar() {
    if (document.getElementById("vsf-mobile-sticky")) return;
    const bar = document.createElement("div");
    bar.id = "vsf-mobile-sticky";
    bar.className =
      "md:hidden fixed bottom-0 inset-x-0 z-40 bg-surface/95 backdrop-blur border-t border-secondary/30 px-3 py-2.5 flex items-center gap-2 shadow-[0_-8px_24px_rgba(1,45,29,0.12)]";
    bar.innerHTML = `
      <a href="#book-visit-anchor" class="flex-1 py-2.5 px-3 rounded-lg bg-primary text-on-primary text-xs font-semibold uppercase tracking-wider text-center border border-secondary/40">
        Book Site Visit
      </a>
      <a href="tel:${cfg.primaryPhoneTel}" class="py-2.5 px-3.5 rounded-lg bg-secondary-fixed text-primary text-xs font-bold tabular-nums flex items-center gap-1 border border-secondary/40">
        <span class="material-symbols-outlined text-[16px]">call</span>
        <span>Call</span>
      </a>
    `;
    document.body.appendChild(bar);
    document.body.classList.add("pb-16", "md:pb-0");
  }

  // 4. Inject Shared Floating Hybrid Live + Mistral AI Chat Widget (if not already present)
  function initChatWidget() {
    let root = document.getElementById("vsf-chat-root");
    if (!root) {
      root = document.createElement("div");
      root.id = "vsf-chat-root";
      root.className = "fixed bottom-20 md:bottom-5 right-4 md:right-5 z-50 flex flex-col items-end";
      root.innerHTML = `
        <div aria-label="Vishwas Farm Advisor Chat" class="hidden mb-3 w-[calc(100vw-2rem)] sm:w-[390px] max-h-[min(580px,calc(100vh-8rem))] bg-surface rounded-2xl border border-secondary/40 shadow-[0_24px_56px_-12px_rgba(8,28,21,0.28)] flex flex-col overflow-hidden" id="vsf-chat-panel" role="dialog">
          <div class="bg-primary text-on-primary px-4 py-3.5 border-b border-secondary/30 flex items-center justify-between gap-2 shrink-0">
            <div class="flex items-center gap-2.5 min-w-0">
              <div class="bg-surface rounded p-1 shrink-0">
                <img alt="Vishwas Logo" class="h-8 w-auto object-contain" src="assets/logo.png">
              </div>
              <div class="min-w-0">
                <p class="font-serif text-base font-semibold text-white leading-tight truncate">Vishwas Farm Desk</p>
                <p class="text-[11px] flex items-center gap-1.5 text-secondary-fixed truncate">
                  <span class="w-2 h-2 rounded-full bg-emerald-400 shrink-0" id="vsf-mode-dot"></span>
                  <span id="vsf-mode-label">Live Advisor • 10 AM – 7 PM IST</span>
                </p>
              </div>
            </div>
            <div class="flex items-center gap-1 shrink-0">
              <button aria-label="Share contact details" class="w-8 h-8 rounded-full hover:bg-white/10 text-secondary-fixed flex items-center justify-center transition-colors" id="vsf-lead-toggle" onclick="toggleVsfLeadBar()" title="Share Name &amp; Phone for Callback" type="button">
                <span class="material-symbols-outlined text-[18px]">badge</span>
              </button>
              <button aria-label="Close chat" class="w-8 h-8 rounded-full hover:bg-white/10 text-white/80 hover:text-white flex items-center justify-center transition-colors" onclick="toggleVsfChat(false)" type="button">
                <span class="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
          </div>

          <form class="hidden bg-surface-container-low px-3.5 py-2.5 border-b border-outline-variant/40 space-y-2 shrink-0" id="vsf-lead-bar" onsubmit="saveVsfLead(event)">
            <div class="flex items-center justify-between">
              <span class="text-[11px] font-bold uppercase tracking-wider text-primary">Share Details for Priority Callback</span>
              <button class="text-[11px] text-on-surface-variant hover:text-primary" onclick="toggleVsfLeadBar(false)" type="button">Hide</button>
            </div>
            <div class="grid grid-cols-2 gap-2">
              <input class="px-2.5 py-1.5 rounded bg-surface border border-outline-variant/60 text-xs text-on-surface focus:outline-none focus:border-primary" id="vsf-visitor-name" placeholder="Your Name" type="text">
              <input class="px-2.5 py-1.5 rounded bg-surface border border-outline-variant/60 text-xs text-on-surface tabular-nums focus:outline-none focus:border-primary" id="vsf-visitor-phone" placeholder="Phone (+91)" required type="tel">
            </div>
            <button class="w-full py-1.5 rounded bg-primary text-on-primary text-[11px] font-semibold uppercase tracking-wider hover:bg-primary-container transition-colors" type="submit">Save Contact Info</button>
          </form>

          <div class="flex-1 overflow-y-auto p-3.5 space-y-2.5 bg-surface min-h-[240px]" id="vsf-messages"></div>

          <div class="hidden px-4 py-1.5 bg-surface text-[11px] text-secondary font-medium italic shrink-0" id="vsf-typing">
            Mistral Farm Concierge is typing…
          </div>

          <div class="px-3.5 pt-2 pb-1 bg-surface border-t border-outline-variant/25 flex items-center gap-1.5 overflow-x-auto shrink-0" id="vsf-quick-chips" style="scrollbar-width:none;">
            <button class="shrink-0 px-2.5 py-1 rounded-full bg-surface-container-low hover:bg-secondary-fixed/40 border border-secondary/25 text-[11px] font-medium text-primary transition-colors" onclick="sendVsfQuick('What plot sizes and returns are offered?')" type="button">Plot sizes &amp; returns</button>
            <button class="shrink-0 px-2.5 py-1 rounded-full bg-surface-container-low hover:bg-secondary-fixed/40 border border-secondary/25 text-[11px] font-medium text-primary transition-colors" onclick="sendVsfQuick('How do I book the free cab site visit?')" type="button">Book free cab visit</button>
            <button class="shrink-0 px-2.5 py-1 rounded-full bg-surface-container-low hover:bg-secondary-fixed/40 border border-secondary/25 text-[11px] font-medium text-primary transition-colors" onclick="sendVsfQuick('How is the 85-acre sandalwood estate secured?')" type="button">24/7 Security</button>
          </div>

          <form class="p-3 bg-surface-container-low border-t border-outline-variant/35 flex items-center gap-2 shrink-0" id="vsf-chat-form" onsubmit="sendVsfMessage(event)">
            <input autocomplete="off" class="flex-1 px-3 py-2 rounded-lg bg-surface border border-outline-variant/60 text-sm text-on-surface focus:outline-none focus:border-primary" id="vsf-chat-input" placeholder="Ask about plots, yields, or site visits…" type="text">
            <button aria-label="Send message" class="w-10 h-10 rounded-lg bg-primary text-secondary-fixed hover:bg-primary-container flex items-center justify-center transition-colors border border-secondary/40 shrink-0" type="submit">
              <span class="material-symbols-outlined text-[19px]">send</span>
            </button>
          </form>
        </div>

        <button aria-expanded="false" aria-label="Open Farm Advisor Chat" class="group flex items-center gap-2.5 pl-3.5 pr-4 py-3 rounded-full bg-primary text-on-primary border border-secondary/50 shadow-[0_14px_34px_-8px_rgba(1,45,29,0.55)] hover:bg-primary-container transition-all duration-200" id="vsf-chat-launcher" onclick="toggleVsfChat()" type="button">
          <span class="relative flex h-2.5 w-2.5">
            <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" id="vsf-launcher-ping"></span>
            <span class="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-400" id="vsf-launcher-dot"></span>
          </span>
          <span class="material-symbols-outlined text-secondary-fixed text-[20px]">forum</span>
          <span class="text-xs font-semibold uppercase tracking-wider whitespace-nowrap" id="vsf-launcher-text">Live Farm Chat</span>
          <span class="hidden px-1.5 py-0.5 rounded-full bg-secondary-fixed text-primary text-[10px] font-bold tabular-nums" id="vsf-unread-pill">1</span>
        </button>
      `;
      document.body.appendChild(root);
    } else {
      root.className = "fixed bottom-20 md:bottom-5 right-4 md:right-5 z-50 flex flex-col items-end";
    }

    if (window.__vsfChatInitialized) return;
    window.__vsfChatInitialized = true;

    let sessionId = localStorage.getItem("vsf_chat_session_id") || "";
    let chatOpen = false;
    let booted = false;
    let messages = [];
    let sse = null;
    let unread = 0;
    let leadSaved = !!localStorage.getItem("vsf_lead_saved");

    function esc(s) {
      return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    }
    function mdLite(s) {
      return esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\*(.+?)\*/g, "<em>$1</em>").replace(/\n/g, "<br>");
    }
    function fmtTime(iso) {
      if (!iso) return "";
      try {
        return new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" });
      } catch (_) {
        return "";
      }
    }

    function applyRoutingUI(routing) {
      if (!routing) return;
      const isHuman = routing.effective_handler === "human";
      const modeDot = document.getElementById("vsf-mode-dot");
      const modeLabel = document.getElementById("vsf-mode-label");
      const lDot = document.getElementById("vsf-launcher-dot");
      const lPing = document.getElementById("vsf-launcher-ping");
      const lText = document.getElementById("vsf-launcher-text");
      if (!modeDot) return;

      if (isHuman) {
        modeDot.className = "w-2 h-2 rounded-full bg-emerald-400 shrink-0";
        modeLabel.textContent = "Live Farm Advisor • Online (10a–7p)";
        lDot.className = "relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-400";
        lPing.className = "animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75";
        lText.textContent = "Live Farm Chat";
      } else {
        modeDot.className = "w-2 h-2 rounded-full bg-secondary-fixed shrink-0";
        modeLabel.textContent = "After-Hours AI Concierge (Mistral)";
        lDot.className = "relative inline-flex rounded-full h-2.5 w-2.5 bg-secondary-fixed";
        lPing.className = "animate-ping absolute inline-flex h-full w-full rounded-full bg-secondary-fixed opacity-75";
        lText.textContent = "Ask Farm Concierge";
      }
    }

    function renderChatMessages() {
      const box = document.getElementById("vsf-messages");
      if (!box) return;
      box.innerHTML = messages
        .map((m) => {
          if (m.sender === "system") {
            return `<div class="bg-surface-container-low border border-secondary/25 rounded-xl p-3 text-xs text-on-surface leading-relaxed">${mdLite(m.content)}</div>`;
          }
          const isMe = m.sender === "visitor";
          const senderTag = isMe ? "You" : m.sender === "ai" ? "Mistral Concierge" : "Farm Advisor";
          return `
            <div class="flex flex-col ${isMe ? "items-end" : "items-start"}">
              <div class="max-w-[85%] rounded-xl px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed ${
                isMe ? "bg-primary text-on-primary border border-secondary/30" : "bg-surface-container-low text-on-surface border border-outline-variant/50"
              }">
                <div class="flex items-center justify-between gap-2 mb-0.5 text-[10px] font-semibold uppercase tracking-wider ${isMe ? "text-secondary-fixed" : "text-secondary"}">
                  <span>${senderTag}</span>
                  <span class="tabular-nums opacity-70">${fmtTime(m.created_at)}</span>
                </div>
                <div>${mdLite(m.content)}</div>
              </div>
            </div>
          `;
        })
        .join("");
      box.scrollTop = box.scrollHeight;
    }

    function connectVisitorSSE(cid) {
      if (sse) sse.close();
      sse = new EventSource(`/api/chat/events/${encodeURIComponent(cid)}`);
      sse.addEventListener("message", (ev) => {
        const msg = JSON.parse(ev.data);
        if (!messages.some((x) => x.id === msg.id)) {
          messages.push(msg);
          renderChatMessages();
          if (!chatOpen && msg.sender !== "visitor") {
            unread++;
            const pill = document.getElementById("vsf-unread-pill");
            pill.textContent = String(unread);
            pill.classList.remove("hidden");
          }
        }
      });
      sse.addEventListener("typing", (ev) => {
        const data = JSON.parse(ev.data);
        document.getElementById("vsf-typing").classList.toggle("hidden", !data.typing);
      });
      sse.addEventListener("routing", (ev) => {
        applyRoutingUI(JSON.parse(ev.data));
      });
    }

    async function ensureSession() {
      if (booted) return;
      booted = true;
      try {
        const res = await fetch(`/api/chat/session?session_id=${encodeURIComponent(sessionId)}`);
        if (!res.ok) return;
        const data = await res.json();
        sessionId = data.id;
        localStorage.setItem("vsf_chat_session_id", sessionId);
        messages = data.messages || [];
        applyRoutingUI(data.routing);
        if (data.visitor_name) document.getElementById("vsf-visitor-name").value = data.visitor_name;
        if (data.visitor_phone) {
          document.getElementById("vsf-visitor-phone").value = data.visitor_phone;
          leadSaved = true;
        }
        renderChatMessages();
        connectVisitorSSE(sessionId);
        if (!leadSaved && data.routing && data.routing.effective_handler === "ai") {
          document.getElementById("vsf-lead-bar").classList.remove("hidden");
        }
      } catch (_) {
        booted = false;
      }
    }

    window.toggleVsfChat = async function (force) {
      chatOpen = typeof force === "boolean" ? force : !chatOpen;
      const panel = document.getElementById("vsf-chat-panel");
      const launcher = document.getElementById("vsf-chat-launcher");
      panel.classList.toggle("hidden", !chatOpen);
      launcher.setAttribute("aria-expanded", String(chatOpen));
      if (chatOpen) {
        unread = 0;
        document.getElementById("vsf-unread-pill").classList.add("hidden");
        await ensureSession();
        setTimeout(() => document.getElementById("vsf-chat-input").focus(), 60);
      }
    };

    window.toggleVsfLeadBar = function (force) {
      const bar = document.getElementById("vsf-lead-bar");
      const show = typeof force === "boolean" ? force : bar.classList.contains("hidden");
      bar.classList.toggle("hidden", !show);
    };

    window.saveVsfLead = async function (e) {
      e.preventDefault();
      await ensureSession();
      const visitor_name = document.getElementById("vsf-visitor-name").value.trim();
      const visitor_phone = document.getElementById("vsf-visitor-phone").value.trim();
      if (!visitor_phone) return;
      await fetch("/api/chat/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: sessionId, visitor_name, visitor_phone })
      });
      leadSaved = true;
      localStorage.setItem("vsf_lead_saved", "1");
      document.getElementById("vsf-lead-bar").classList.add("hidden");
    };

    window.sendVsfQuick = async function (text) {
      document.getElementById("vsf-chat-input").value = text;
      document.getElementById("vsf-quick-chips").classList.add("hidden");
      await window.sendVsfMessage(new Event("submit"));
    };

    window.sendVsfMessage = async function (e) {
      if (e && e.preventDefault) e.preventDefault();
      const input = document.getElementById("vsf-chat-input");
      const content = input.value.trim();
      if (!content) return;
      input.value = "";
      await ensureSession();
      const res = await fetch("/api/chat/message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: sessionId, content })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.session_id && data.session_id !== sessionId) {
          sessionId = data.session_id;
          localStorage.setItem("vsf_chat_session_id", sessionId);
          connectVisitorSSE(sessionId);
        }
        if (data.message && !messages.some((x) => x.id === data.message.id)) {
          messages.push(data.message);
          renderChatMessages();
        }
        applyRoutingUI(data.routing);
        if (!leadSaved && messages.filter((m) => m.sender === "visitor").length >= 1) {
          document.getElementById("vsf-lead-bar").classList.remove("hidden");
        }
      }
    };

    fetch("/api/chat/status")
      .then((r) => (r.ok ? r.json() : null))
      .then((st) => {
        if (st) applyRoutingUI(st);
      })
      .catch(() => {});
  }

  // 5. Shared Interactive Pan-and-Zoom Master Site Layout Plan (Inline + Fullscreen Modal)
  function createPanZoomController(stageEl, imgEl, labelEl, opts) {
    const minScale = 1;
    const maxScale = 6;
    let scale = 1;
    let tx = 0;
    let ty = 0;
    let dragging = false;
    let startX = 0;
    let startY = 0;
    let startTx = 0;
    let startTy = 0;
    let moved = false;
    let pinchStartDist = 0;
    let pinchStartScale = 1;

    function clampTranslation(nextScale, nextTx, nextTy) {
      if (nextScale <= 1.001) return { x: 0, y: 0 };
      const rect = stageEl.getBoundingClientRect();
      const maxOffsetX = ((nextScale - 1) * rect.width) / 2;
      const maxOffsetY = ((nextScale - 1) * rect.height) / 2;
      return {
        x: Math.max(-maxOffsetX, Math.min(maxOffsetX, nextTx)),
        y: Math.max(-maxOffsetY, Math.min(maxOffsetY, nextTy))
      };
    }

    function apply(animate) {
      imgEl.style.transition = animate ? "transform 180ms cubic-bezier(0.22, 1, 0.36, 1)" : "none";
      imgEl.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${scale})`;
      stageEl.style.cursor = scale > 1.02 ? (dragging ? "grabbing" : "grab") : "zoom-in";
      if (labelEl) labelEl.textContent = `${Math.round(scale * 100)}%`;
      if (opts && opts.onScaleChange) opts.onScaleChange(scale);
    }

    function zoomTo(targetScale, focalClientX, focalClientY, animate) {
      const nextScale = Math.max(minScale, Math.min(maxScale, targetScale));
      const rect = stageEl.getBoundingClientRect();
      const cx = typeof focalClientX === "number" ? focalClientX - (rect.left + rect.width / 2) : 0;
      const cy = typeof focalClientY === "number" ? focalClientY - (rect.top + rect.height / 2) : 0;
      const ratio = nextScale / scale;
      const rawTx = cx - (cx - tx) * ratio;
      const rawTy = cy - (cy - ty) * ratio;
      const clamped = clampTranslation(nextScale, rawTx, rawTy);
      scale = nextScale;
      tx = clamped.x;
      ty = clamped.y;
      apply(animate !== false);
    }

    stageEl.addEventListener("pointerdown", function (e) {
      if (e.pointerType === "touch") return;
      if (e.button !== 0) return;
      dragging = true;
      moved = false;
      startX = e.clientX;
      startY = e.clientY;
      startTx = tx;
      startTy = ty;
      stageEl.setPointerCapture(e.pointerId);
      apply(false);
    });

    stageEl.addEventListener("pointermove", function (e) {
      if (!dragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) moved = true;
      if (scale <= 1.02) return;
      const clamped = clampTranslation(scale, startTx + dx, startTy + dy);
      tx = clamped.x;
      ty = clamped.y;
      apply(false);
    });

    function endDrag(e) {
      if (!dragging) return;
      dragging = false;
      try {
        stageEl.releasePointerCapture(e.pointerId);
      } catch (_) {}
      apply(false);
    }
    stageEl.addEventListener("pointerup", endDrag);
    stageEl.addEventListener("pointercancel", endDrag);

    stageEl.addEventListener("dblclick", function (e) {
      e.preventDefault();
      const next = scale < 2 ? 2.5 : scale < 4 ? 4.5 : 1;
      zoomTo(next, e.clientX, e.clientY, true);
    });

    stageEl.addEventListener("click", function (e) {
      if (!moved && scale <= 1.02 && opts && opts.clickToZoomIn) {
        zoomTo(2.25, e.clientX, e.clientY, true);
      }
    });

    stageEl.addEventListener(
      "wheel",
      function (e) {
        const allowWheel = (opts && opts.alwaysWheelZoom) || e.ctrlKey || e.metaKey || scale > 1.02;
        if (!allowWheel) return;
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
        zoomTo(scale * factor, e.clientX, e.clientY, false);
      },
      { passive: false }
    );

    // Touch drag + 2-finger pinch zoom
    stageEl.addEventListener(
      "touchstart",
      function (e) {
        if (e.touches.length === 2) {
          pinchStartDist = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
          );
          pinchStartScale = scale;
        } else if (e.touches.length === 1 && scale > 1.02) {
          startX = e.touches[0].clientX;
          startY = e.touches[0].clientY;
          startTx = tx;
          startTy = ty;
        }
      },
      { passive: true }
    );

    stageEl.addEventListener(
      "touchmove",
      function (e) {
        if (e.touches.length === 2 && pinchStartDist > 0) {
          e.preventDefault();
          const dist = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
          );
          const midX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
          const midY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
          zoomTo(pinchStartScale * (dist / pinchStartDist), midX, midY, false);
        } else if (e.touches.length === 1 && scale > 1.02) {
          e.preventDefault();
          const dx = e.touches[0].clientX - startX;
          const dy = e.touches[0].clientY - startY;
          const clamped = clampTranslation(scale, startTx + dx, startTy + dy);
          tx = clamped.x;
          ty = clamped.y;
          apply(false);
        }
      },
      { passive: false }
    );

    apply(false);
    return {
      zoomIn: () => zoomTo(scale < 1.8 ? 2 : scale < 3.2 ? 3.5 : Math.min(maxScale, scale + 1.25), undefined, undefined, true),
      zoomOut: () => zoomTo(scale <= 1.6 ? 1 : scale / 1.45, undefined, undefined, true),
      setScale: (s) => zoomTo(s, undefined, undefined, true),
      reset: () => zoomTo(1, undefined, undefined, true),
      getScale: () => scale
    };
  }

  function renderLegendItems(dark) {
    const txt = dark ? "text-surface-container-high" : "text-on-surface";
    return `
      <div class="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-medium ${txt}">
        <span class="font-bold uppercase tracking-wider text-[10px] ${dark ? "text-secondary-fixed" : "text-secondary"}">Plot Status:</span>
        <span class="inline-flex items-center gap-1.5"><span class="w-3 h-3 rounded-sm bg-[#4ea832] border border-black/20 inline-block"></span>Booked</span>
        <span class="inline-flex items-center gap-1.5"><span class="w-3 h-3 rounded-sm bg-[#d96b38] border border-black/20 inline-block"></span>Registered</span>
        <span class="inline-flex items-center gap-1.5"><span class="w-3 h-3 rounded-sm bg-[#f3d55b] border border-black/20 inline-block"></span>Linked / Reserved</span>
        <span class="inline-flex items-center gap-1.5"><span class="w-3 h-3 rounded-sm bg-[#e676b8] border border-black/20 inline-block"></span>Partially Paid</span>
        <span class="inline-flex items-center gap-1.5"><span class="w-3 h-3 rounded-sm bg-white border border-primary/50 inline-block"></span><strong>Available Plots</strong></span>
      </div>
    `;
  }

  function mountInlineSiteMaps() {
    document.querySelectorAll("[data-vsf-site-map]").forEach((host, idx) => {
      if (host.dataset.vsfMounted === "1") return;
      host.dataset.vsfMounted = "1";
      const stageHeight = host.dataset.height || "h-[360px] sm:h-[480px] lg:h-[560px]";
      const compact = host.dataset.compact === "true";

      host.innerHTML = `
        <div class="bg-surface rounded-2xl border border-secondary/35 estate-shadow overflow-hidden flex flex-col">
          <!-- Top Zoom Toolbar -->
          <div class="bg-primary text-on-primary px-4 py-3 border-b border-secondary/30 flex flex-wrap items-center justify-between gap-2.5">
            <div class="flex items-center gap-2 min-w-0">
              <span class="material-symbols-outlined text-secondary-fixed text-lg shrink-0">map</span>
              <div class="min-w-0">
                <p class="font-serif text-sm sm:text-base font-bold text-white leading-tight truncate">Master Site Layout Plan · Macharajanahalli, Pavagada</p>
                ${compact ? "" : `<p class="text-[11px] text-surface-container-high/80 truncate">Survey Nos. 74/1, 75/1–4, 78/1–4 &amp; 79/1–4 · Click or use + to zoom up to 600%</p>`}
              </div>
            </div>
            <div class="flex flex-wrap items-center gap-1.5 tabular-nums">
              <button type="button" data-act="out" aria-label="Zoom out" class="w-8 h-8 rounded-lg bg-primary-container hover:bg-white/15 border border-secondary/40 text-white flex items-center justify-center transition-colors" title="Zoom Out">
                <span class="material-symbols-outlined text-base">remove</span>
              </button>
              <span data-act="label" class="min-w-[48px] text-center text-xs font-bold text-secondary-fixed px-1">100%</span>
              <button type="button" data-act="in" aria-label="Zoom in" class="w-8 h-8 rounded-lg bg-primary-container hover:bg-white/15 border border-secondary/40 text-white flex items-center justify-center transition-colors" title="Zoom In">
                <span class="material-symbols-outlined text-base">add</span>
              </button>
              <button type="button" data-scale="2.5" class="hidden sm:inline-flex px-2.5 py-1.5 rounded-lg bg-primary-container hover:bg-white/15 border border-secondary/35 text-[11px] font-bold text-secondary-fixed transition-colors">2.5×</button>
              <button type="button" data-scale="4.5" class="hidden sm:inline-flex px-2.5 py-1.5 rounded-lg bg-primary-container hover:bg-white/15 border border-secondary/35 text-[11px] font-bold text-secondary-fixed transition-colors">4.5×</button>
              <button type="button" data-act="reset" class="px-2.5 py-1.5 rounded-lg bg-primary-container hover:bg-white/15 border border-secondary/35 text-[11px] font-semibold text-white transition-colors">Reset</button>
              <button type="button" data-act="fullscreen" class="px-2.5 py-1.5 rounded-lg bg-secondary-fixed text-primary hover:bg-secondary-container text-[11px] font-bold uppercase tracking-wider inline-flex items-center gap-1 transition-colors shadow-sm" title="Open Fullscreen Interactive Map">
                <span class="material-symbols-outlined text-[15px]">open_in_full</span>
                <span>Fullscreen</span>
              </button>
              <a href="assets/maps/site-layout-plan.pdf" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1.5 rounded-lg bg-primary-container hover:bg-white/15 border border-secondary/40 text-[11px] font-semibold text-secondary-fixed inline-flex items-center gap-1 transition-colors" title="Download Original Vector PDF">
                <span class="material-symbols-outlined text-[15px]">download</span>
                <span class="hidden md:inline">PDF</span>
              </a>
            </div>
          </div>

          <!-- Interactive Zoom Stage -->
          <div data-act="stage" class="relative w-full ${stageHeight} bg-[#f7f5ef] overflow-hidden select-none flex items-center justify-center">
            <picture class="w-full h-full flex items-center justify-center pointer-events-none">
              <source srcset="assets/maps/site-layout-plan-hd.webp" type="image/webp">
              <img data-act="img" src="assets/maps/site-layout-plan-hd.jpg" alt="Vishwas Sandalwood Farms Official Surveyed Site Layout Plan showing plot numbers, Gunta sizes, and booking status" loading="lazy" draggable="false" class="max-w-full max-h-full w-auto h-auto object-contain will-change-transform select-none pointer-events-none">
            </picture>
            <div data-act="hint" class="pointer-events-none absolute bottom-3 right-3 px-3 py-1.5 rounded-full bg-primary/90 text-secondary-fixed text-[11px] font-semibold border border-secondary/40 shadow-md flex items-center gap-1.5">
              <span class="material-symbols-outlined text-sm">pinch_zoom_out</span>
              <span>Click map or + to zoom plot numbers · Drag to pan</span>
            </div>
          </div>

          <!-- Bottom Legend & Quick Booking Footer -->
          <div class="px-4 py-3 bg-surface-container-low border-t border-outline-variant/40 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            ${renderLegendItems(false)}
            <a href="#book-visit-anchor" class="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary text-secondary-fixed text-xs font-bold uppercase tracking-wider hover:bg-primary-container transition-colors border border-secondary/40 shrink-0">
              <span class="material-symbols-outlined text-sm">event_available</span>
              <span>Inquire About Available White Plots</span>
            </a>
          </div>
        </div>
      `;

      const stage = host.querySelector('[data-act="stage"]');
      const img = host.querySelector('[data-act="img"]');
      const label = host.querySelector('[data-act="label"]');
      const hint = host.querySelector('[data-act="hint"]');

      const ctrl = createPanZoomController(stage, img, label, {
        alwaysWheelZoom: false,
        clickToZoomIn: true,
        onScaleChange: (s) => {
          if (hint) hint.style.opacity = s > 1.05 ? "0" : "1";
        }
      });

      host.querySelector('[data-act="in"]').addEventListener("click", ctrl.zoomIn);
      host.querySelector('[data-act="out"]').addEventListener("click", ctrl.zoomOut);
      host.querySelector('[data-act="reset"]').addEventListener("click", ctrl.reset);
      host.querySelector('[data-act="fullscreen"]').addEventListener("click", () => {
        window.openSiteMapModal(Math.max(1.5, ctrl.getScale()));
      });
      host.querySelectorAll("[data-scale]").forEach((btn) => {
        btn.addEventListener("click", () => ctrl.setScale(parseFloat(btn.dataset.scale)));
      });
    });
  }

  function ensureGlobalSiteMapModal() {
    if (document.getElementById("vsf-sitemap-modal")) return;
    const modal = document.createElement("div");
    modal.id = "vsf-sitemap-modal";
    modal.className = "hidden fixed inset-0 z-[60] bg-[#012d1d]/95 backdrop-blur-sm p-2 sm:p-4 flex flex-col";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-label", "Interactive Site Layout Plan");
    modal.innerHTML = `
      <div class="max-w-7xl w-full mx-auto flex-1 flex flex-col bg-surface rounded-2xl overflow-hidden border border-secondary/50 shadow-2xl">
        <div class="bg-primary text-on-primary px-4 py-3 border-b border-secondary/35 flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <span class="material-symbols-outlined text-secondary-fixed">map</span>
            <div class="min-w-0">
              <p class="font-serif text-base sm:text-lg font-bold text-white leading-tight truncate">Official Site Layout Plan · Vishwas Sandalwood Farms</p>
              <p class="text-[11px] text-surface-container-high/80 truncate">Scroll wheel / pinch to zoom (up to 600%) · Drag to inspect individual plot numbers &amp; Guntas</p>
            </div>
          </div>
          <div class="flex flex-wrap items-center gap-1.5 tabular-nums">
            <button type="button" id="vsf-sm-out" aria-label="Zoom out" class="w-8 h-8 rounded-lg bg-primary-container hover:bg-white/15 border border-secondary/40 text-white flex items-center justify-center">
              <span class="material-symbols-outlined text-base">remove</span>
            </button>
            <span id="vsf-sm-label" class="min-w-[50px] text-center text-xs font-bold text-secondary-fixed">100%</span>
            <button type="button" id="vsf-sm-in" aria-label="Zoom in" class="w-8 h-8 rounded-lg bg-primary-container hover:bg-white/15 border border-secondary/40 text-white flex items-center justify-center">
              <span class="material-symbols-outlined text-base">add</span>
            </button>
            <button type="button" data-sm-scale="2.5" class="px-2.5 py-1.5 rounded-lg bg-primary-container hover:bg-white/15 border border-secondary/35 text-[11px] font-bold text-secondary-fixed">2.5×</button>
            <button type="button" data-sm-scale="4.5" class="px-2.5 py-1.5 rounded-lg bg-primary-container hover:bg-white/15 border border-secondary/35 text-[11px] font-bold text-secondary-fixed">4.5×</button>
            <button type="button" id="vsf-sm-reset" class="px-2.5 py-1.5 rounded-lg bg-primary-container hover:bg-white/15 border border-secondary/35 text-[11px] font-semibold text-white">Reset</button>
            <a href="assets/maps/site-layout-plan.pdf" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-lg bg-secondary-fixed text-primary hover:bg-secondary-container text-[11px] font-bold uppercase tracking-wider inline-flex items-center gap-1">
              <span class="material-symbols-outlined text-[15px]">download</span> PDF
            </a>
            <button type="button" id="vsf-sm-close" aria-label="Close map viewer" class="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center ml-1">
              <span class="material-symbols-outlined text-lg">close</span>
            </button>
          </div>
        </div>

        <div id="vsf-sm-stage" class="relative flex-1 bg-[#f7f5ef] overflow-hidden select-none flex items-center justify-center">
          <picture class="w-full h-full flex items-center justify-center pointer-events-none">
            <source srcset="assets/maps/site-layout-plan-hd.webp" type="image/webp">
            <img id="vsf-sm-img" src="assets/maps/site-layout-plan-hd.jpg" alt="Vishwas Sandalwood Farms Zoomable Master Site Layout Plan" draggable="false" class="max-w-full max-h-full w-auto h-auto object-contain will-change-transform select-none pointer-events-none">
          </picture>
        </div>

        <div class="px-4 py-3 bg-primary text-on-primary border-t border-secondary/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          ${renderLegendItems(true)}
          <a href="#book-visit-anchor" id="vsf-sm-book" class="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-secondary-fixed text-primary text-xs font-bold uppercase tracking-wider hover:bg-secondary-container transition-colors shrink-0">
            <span class="material-symbols-outlined text-sm">event_available</span>
            <span>Reserve Site Visit for Available Plots</span>
          </a>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    const ctrl = createPanZoomController(
      document.getElementById("vsf-sm-stage"),
      document.getElementById("vsf-sm-img"),
      document.getElementById("vsf-sm-label"),
      { alwaysWheelZoom: true, clickToZoomIn: true }
    );

    document.getElementById("vsf-sm-in").addEventListener("click", ctrl.zoomIn);
    document.getElementById("vsf-sm-out").addEventListener("click", ctrl.zoomOut);
    document.getElementById("vsf-sm-reset").addEventListener("click", ctrl.reset);
    modal.querySelectorAll("[data-sm-scale]").forEach((b) => {
      b.addEventListener("click", () => ctrl.setScale(parseFloat(b.dataset.smScale)));
    });

    function close() {
      modal.classList.add("hidden");
      document.body.style.overflow = "";
    }
    document.getElementById("vsf-sm-close").addEventListener("click", close);
    document.getElementById("vsf-sm-book").addEventListener("click", close);
    modal.addEventListener("click", (e) => {
      if (e.target === modal) close();
    });
    document.addEventListener("keydown", (e) => {
      if (modal.classList.contains("hidden")) return;
      if (e.key === "Escape") close();
      else if (e.key === "+" || e.key === "=") ctrl.zoomIn();
      else if (e.key === "-") ctrl.zoomOut();
      else if (e.key === "0") ctrl.reset();
    });

    window.openSiteMapModal = function (initialScale) {
      modal.classList.remove("hidden");
      document.body.style.overflow = "hidden";
      requestAnimationFrame(() => {
        ctrl.reset();
        if (typeof initialScale === "number" && initialScale > 1) {
          ctrl.setScale(initialScale);
        }
      });
    };
    window.closeSiteMapModal = close;
  }

  document.addEventListener("DOMContentLoaded", function () {
    syncConfigBindings();
    initSiteVisitForm();
    injectMobileStickyBar();
    initChatWidget();
    ensureGlobalSiteMapModal();
    mountInlineSiteMaps();
  });
})();
