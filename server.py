#!/usr/bin/env python3
"""
Vishwas Sandalwood Farms — Full-Stack Web & Hybrid Chat Server
Serves:
  - /               -> index.html & static assets
  - /agent          -> agent.html (Built-in Live Agent Inbox & Routing Console)
  - /api/chat/*     -> Visitor chat session, lead capture, messages, SSE live stream
  - /api/agent/*    -> PIN-protected agent inbox, manual Online/AI override, AI draft, SSE stream

Routing Logic:
  - Auto Mode: 10:00 AM – 7:00 PM IST -> Live Human Agent
               7:00 PM – 10:00 AM IST -> Open-Source Mistral AI Concierge
  - Manual Override: Agent can force "human" or "ai" globally or per-conversation.
"""

from __future__ import annotations

import hashlib
import hmac
import json
import mimetypes
import os
import queue
import re
import secrets
import sqlite3
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "chat_data.db"
IST = timezone(timedelta(hours=5, minutes=30))


def load_dotenv(path: Path) -> None:
    if not path.exists():
        return
    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        k = k.strip()
        v = v.strip().strip('"').strip("'")
        if k and k not in os.environ:
            os.environ[k] = v


load_dotenv(BASE_DIR / ".env")

PORT = int(os.environ.get("PORT", "8080"))
AGENT_PIN = os.environ.get("AGENT_PIN", "2026")
BUSINESS_START_HOUR = int(os.environ.get("BUSINESS_START_HOUR", "10"))
BUSINESS_END_HOUR = int(os.environ.get("BUSINESS_END_HOUR", "19"))
TOKEN_SECRET = os.environ.get("TOKEN_SECRET", secrets.token_hex(32))

# Grounded Knowledge Base for Open-Source Mistral Model
SYSTEM_PROMPT = """You are the official Concierge for Vishwas Sandalwood Farms, an 85-acre institutional-grade managed Indian White Sandalwood (Santalum album / Shrigandha - ಶ್ರೀಗಂಧ) agroforestry estate in Tumkur District, Karnataka.

STRICT VERIFIED FACTS (Never invent prices, acreage, or promises outside these facts):
- Total Estate Size: 85 Acres with compound wall, multi-strand barbed wire fencing, 24/7 night-vision CCTV, routine drone patrols, trained dog squad, and licensed armed security at gates.
- Exact Estate Location: Macharajanahalli, Kasaba Hobli, Pavagada Taluk, Tumkur District, Karnataka – 561202.
- Bengaluru City Office: 5th Floor, Chowriappa Complex, 41, "B" Wing, Lavelle Road, Bengaluru, Karnataka – 560001.
- Sales & Phase Pricing (85-Acre Estate): Phase 1 (40 Acres Sold Out — price appreciated ₹200 → ₹249 → ₹299/sq ft), Phase 2 (Now Selling — 40 Acres Open for Sale at ₹412/sq ft), Phase 3 (Upcoming — ₹999/sq ft).
- Plot Configurations (1 Gunta = 1,089 sq ft):
  1. 5.5 Guntas (Starter Plot): ~6,000 sq ft — starting from ₹18,00,000 (payment flexibility available)
  2. 10 Guntas (Quarter Acre): 10,890 sq ft
  3. 20 Guntas (Half Acre): 21,780 sq ft
  4. 40 Guntas (1 Acre): 43,560 sq ft
  All parcels come with clear individual title, registered Sale Deed, separate RTC, and mutation records.
- Primary Bio-Asset: 40–50 registered Indian White Sandalwood trees per plot, cultivated with proven Host-Tree Symbiosis (Casuarina / Dalbergia / Sesbania) under Karnataka Forest Department regulations.
- Projected Returns:
  1. Sandalwood (12–15 year maturation): ₹1.0 – ₹1.5 Crore projected per unit harvest valuation (benchmark auction price ₹17,000/kg in 2024; projected ₹20,000–₹22,000/kg by 2030).
  2. Kesar Badam & Alphonso Mango intercrop: ₹50,000 – ₹80,000 / year recurring yield.
  3. Jamun, Guava & Pomegranate orchards: ₹30,000 – ₹50,000 / year seasonal return from Year 3.
  4. Organic Seasonal Vegetables & Holstein Friesian (HF) Pure Organic Cow Dairy: Doorstep produce delivery to plot owners in Bengaluru (no honey or beekeeping).
- Site Developments & Infrastructure (7 Core Milestones on Site):
  1. Perimeter Compound Wall & multi-strand security fencing around all 85 acres
  2. 24/7 HD Night-Vision CCTV Surveillance, drone patrols, dog squad & armed gate security
  3. Concrete Internal Roads (30ft primary & 20ft internal avenues) with stone plot demarcation
  4. Eco-Luxury Weekend Cottages (terracotta tile roofs, verandas & manicured lawns)
  5. Dedicated Electric Supply (on-site transformer, estate power feeder lines & solar backup)
  6. Organic Cow Farming (Holstein Friesian dairy unit & Jeevamrutha organic soil nutrition)
  7. Automated Drip Irrigation (high-yield borewells with 100% root-zone micro-drip coverage)
  Plus Clubhouse Lounge, Swimming Pool, Cottages & Resort Facilities, Farm-to-Plate Dining, Robotic Center, Robotic Cafe, Multipurpose Hall, Amphitheatre, Indoor & Outdoor Games, Children's Nature Park, Tree House, Jogging Park & Ayurvedic Herbal Trails, Spa & Fish Spa, Yoga Centre, Temple, Rock Garden, Estate EV Buggies, Watch Tower, Organic Store, Organic Centre, Stud Farm, Honey Bee Farm, Poultry Farm, and Rabbit Farm.
- Key Connectivity: Chitravathi Dam (~15 mins), Budibetta Waterfalls (38 km / ~40 mins), Lepakshi Temple (38 km / ~45 mins), Madhugiri Monolithic Fort (58 km / ~55 mins), Isha Foundation Adiyogi Chikkaballapur (90 km / ~75 mins), Devanahalli Bengaluru International Airport BLR (120 km via NH 44).
- Guided Site Visits: Complimentary chauffeured AC cab pickup & drop from Bengaluru or Tumkur + authentic organic farm lunch for up to 4 family members.
- Direct Stewardship Phone / WhatsApp: +91 9364771345 (Live human farm advisor hours: 10:00 AM – 7:00 PM IST).

CONVERSATION GUIDELINES:
- Keep answers warm, concise (2–4 short sentences or crisp bullet points), refined, and factual.
- If the visitor asks for exact per-sqft/plot purchase price or plot availability map, note that plots start from ₹18,00,000 for 5.5 Guntas (~6,000 sq ft), while pricing for 10 Guntas (Quarter Acre · 10,890 sq ft), 20 Guntas (Half Acre · 21,780 sq ft), and 40 Guntas (1 Acre · 43,560 sq ft) depends on phase and orientation, and invite them to share their Name & Phone Number (or call +91 9364771345) so our Senior Farm Advisor can share the official cost sheet and plot map at 10:00 AM IST.
- Gently encourage leaving their Name and Phone Number if not yet shared so our advisor can arrange their complimentary site visit or send the brochure.
"""

# ---------------------------------------------------------------------------
# Database Layer (Thread-safe SQLite)
# ---------------------------------------------------------------------------
db_lock = threading.RLock()


def get_db() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, timeout=10, check_same_thread=False)
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    with db_lock:
        conn = get_db()
        try:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS settings (
                    key TEXT PRIMARY KEY,
                    value TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS conversations (
                    id TEXT PRIMARY KEY,
                    visitor_name TEXT DEFAULT '',
                    visitor_phone TEXT DEFAULT '',
                    plot_interest TEXT DEFAULT '',
                    agent_notes TEXT DEFAULT '',
                    mode_override TEXT DEFAULT 'default',
                    unread_for_agent INTEGER DEFAULT 0,
                    status TEXT DEFAULT 'open',
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS messages (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    conversation_id TEXT NOT NULL,
                    sender TEXT NOT NULL,
                    content TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    FOREIGN KEY(conversation_id) REFERENCES conversations(id)
                );
                INSERT OR IGNORE INTO settings (key, value) VALUES ('routing_mode', 'auto');
                """
            )
            conn.commit()
        finally:
            conn.close()


init_db()

# ---------------------------------------------------------------------------
# Pub/Sub Broker for Real-Time SSE Streams
# ---------------------------------------------------------------------------
sse_lock = threading.Lock()
agent_subscribers: list[queue.Queue[dict[str, Any]]] = []
visitor_subscribers: dict[str, list[queue.Queue[dict[str, Any]]]] = {}


def broadcast_agent(event_type: str, payload: Any) -> None:
    msg = {"event": event_type, "data": payload}
    with sse_lock:
        for q in list(agent_subscribers):
            try:
                q.put_nowait(msg)
            except queue.Full:
                pass


def broadcast_visitor(conv_id: str, event_type: str, payload: Any) -> None:
    msg = {"event": event_type, "data": payload}
    with sse_lock:
        for q in list(visitor_subscribers.get(conv_id, [])):
            try:
                q.put_nowait(msg)
            except queue.Full:
                pass


# ---------------------------------------------------------------------------
# Time & Routing Helpers
# ---------------------------------------------------------------------------
def now_ist() -> datetime:
    return datetime.now(IST)


def iso_now() -> str:
    return now_ist().isoformat(timespec="seconds")


def get_routing_mode() -> str:
    with db_lock:
        conn = get_db()
        try:
            row = conn.execute("SELECT value FROM settings WHERE key='routing_mode'").fetchone()
            return row["value"] if row else "auto"
        finally:
            conn.close()


def set_routing_mode(mode: str) -> None:
    if mode not in ("auto", "human", "ai"):
        mode = "auto"
    with db_lock:
        conn = get_db()
        try:
            conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('routing_mode', ?)", (mode,))
            conn.commit()
        finally:
            conn.close()


def get_mistral_config() -> dict[str, Any]:
    load_dotenv(BASE_DIR / ".env")
    mistral_key = os.environ.get("MISTRAL_API_KEY", "").strip()
    openrouter_key = os.environ.get("OPENROUTER_API_KEY", "").strip()
    custom_model = os.environ.get("MISTRAL_MODEL", "").strip()
    if mistral_key:
        return {
            "configured": True,
            "provider": "Mistral API",
            "url": "https://api.mistral.ai/v1/chat/completions",
            "api_key": mistral_key,
            "model": custom_model or "open-mistral-nemo",
        }
    if openrouter_key:
        model = custom_model or "mistralai/mistral-nemo"
        if "/" not in model:
            model = f"mistralai/{model}"
        return {
            "configured": True,
            "provider": "OpenRouter (Mistral)",
            "url": "https://openrouter.ai/api/v1/chat/completions",
            "api_key": openrouter_key,
            "model": model,
        }
    return {
        "configured": False,
        "provider": "Built-in Vishwas Knowledge Fallback (Add MISTRAL_API_KEY in .env for live LLM)",
        "url": "",
        "api_key": "",
        "model": custom_model or "open-mistral-nemo",
    }


def compute_status(conv_override: str = "default") -> dict[str, Any]:
    now = now_ist()
    in_business_hours = BUSINESS_START_HOUR <= now.hour < BUSINESS_END_HOUR
    global_mode = get_routing_mode()

    if conv_override in ("human", "ai"):
        effective = conv_override
    elif global_mode in ("human", "ai"):
        effective = global_mode
    else:
        effective = "human" if in_business_hours else "ai"

    cfg = get_mistral_config()
    return {
        "effective_handler": effective,  # "human" | "ai"
        "global_routing_mode": global_mode,  # "auto" | "human" | "ai"
        "in_business_hours": in_business_hours,
        "ist_time": now.strftime("%I:%M %p IST"),
        "schedule_label": "10:00 AM – 7:00 PM IST",
        "mistral_configured": cfg["configured"],
        "mistral_provider": cfg["provider"],
        "mistral_model": cfg["model"],
    }


# ---------------------------------------------------------------------------
# Auth Token Helpers for /agent
# ---------------------------------------------------------------------------
def create_agent_token() -> str:
    exp = str(int(time.time()) + 86400 * 7)
    sig = hmac.new(TOKEN_SECRET.encode(), exp.encode(), hashlib.sha256).hexdigest()
    return f"{exp}.{sig}"


def verify_agent_token(token: str) -> bool:
    if not token or "." not in token:
        return False
    exp_str, sig = token.split(".", 1)
    if not exp_str.isdigit() or int(exp_str) < int(time.time()):
        return False
    expected = hmac.new(TOKEN_SECRET.encode(), exp_str.encode(), hashlib.sha256).hexdigest()
    return hmac.compare_digest(sig, expected)


# ---------------------------------------------------------------------------
# Open-Source Mistral Inference + Grounded Fallback
# ---------------------------------------------------------------------------
def extract_phone_and_name(text: str) -> tuple[str | None, str | None]:
    phone = None
    m = re.search(r"(?:\+?91[\s\-]?)?([6-9]\d{9})\b", text)
    if m:
        phone = "+91 " + m.group(1)
    name = None
    nm = re.search(r"(?:my name is|i am|this is)\s+([A-Za-z]+)(?:\s+([A-Za-z]+))?", text, re.IGNORECASE)
    if nm:
        first = nm.group(1).strip()
        second = (nm.group(2) or "").strip()
        stop_words = {"interested", "looking", "asking", "calling", "from", "and", "my", "phone", "mobile", "number", "in", "here"}
        if first.lower() not in stop_words:
            name = first.title() + (f" {second.title()}" if second and second.lower() not in stop_words else "")
    return name, phone


def fallback_concierge_reply(user_text: str, visitor_name: str, visitor_phone: str) -> str:
    q = user_text.lower()
    lead_nudge = (
        ""
        if visitor_phone
        else " Feel free to share your name and 10-digit mobile number here so our Senior Farm Advisor can call you at 10:00 AM IST with the cost sheet and plot availability."
    )
    if any(w in q for w in ("price", "cost", "rate", "lakhs", "crore", "how much", "investment", "plot", "gunta", "acre", "sqft")):
        return (
            "Vishwas Sandalwood Farms offers four registered plot configurations (1 Gunta = 1,089 sq ft): **5.5 Guntas** (~6,000 sq ft, starting from ₹18,00,000), **10 Guntas / Quarter Acre** (10,890 sq ft), **20 Guntas / Half Acre** (21,780 sq ft), and **40 Guntas / 1 Acre** (43,560 sq ft) with payment flexibility options. "
            "Each unit carries an indicative 15-year sandalwood harvest projection alongside recurring seasonal fruit orchard yields."
            + lead_nudge
        )
    if any(w in q for w in ("visit", "cab", "pickup", "tour", "inspection", "location", "where", "address")):
        return (
            "Our 85-acre estate is at **Macharajanahalli, Kasaba Hobli, Pavagada Taluk, Tumkur District – 561202** (~120 km from Bengaluru Airport via NH 44, and ~45 mins from Lepakshi Temple). "
            "We arrange **complimentary AC cab pickup & drop** from Bengaluru/Tumkur with an organic farm lunch for up to 4 family members."
            + lead_nudge
        )
    if any(w in q for w in ("secur", "safe", "cctv", "guard", "wall", "fence", "drone", "develop", "road", "cottage", "electric", "power", "drip", "cow")):
        return (
            "On-ground site developments across our 85-acre estate include: **Perimeter Compound Wall**, **24/7 HD CCTV Surveillance** (with armed security & K9 squad), **30ft & 20ft Internal Concrete Roads**, **Eco-Luxury Weekend Cottages**, **Dedicated Electric Supply** (transformer + solar backup), **Organic Cow Farming**, and **100% Automated Drip Irrigation**."
            + lead_nudge
        )
    if any(w in q for w in ("return", "yield", "income", "mango", "crop", "sandalwood", "harvest")):
        return (
            "Every plot combines long-term capital growth with recurring seasonal income: **40–50 Sandalwood trees** (₹1.0–₹1.5 Cr projected in 12–15 yrs), **Kesar Badam Mango** (₹50k–₹80k/yr), **Jamun & Pomegranate** (₹30k–₹50k/yr from Year 3), plus doorstep organic seasonal vegetables and HF cow dairy in Bengaluru."
            + lead_nudge
        )
    if visitor_phone:
        greet = f"Thank you, {visitor_name}!" if visitor_name else "Thank you!"
        return (
            f"{greet} I've noted your number ({visitor_phone}) for our Farm Stewardship Desk (live 10:00 AM – 7:00 PM IST). "
            "Our advisor will reach out promptly—meanwhile, ask me anything about our 85-acre Tumkur estate, sandalwood yields, security, or complimentary cab site visits!"
        )
    return (
        "Welcome to **Vishwas Sandalwood Farms** (After-Hours Concierge). Our human advisor desk is live daily from **10:00 AM – 7:00 PM IST** (+91 9364771345), and I'm here right now to help with plot configurations (5.5, 10, 20 & 40 Guntas), sandalwood & orchard projections, security, or booking a complimentary cab site visit."
        + lead_nudge
    )


def generate_mistral_reply(conv_id: str) -> str:
    with db_lock:
        conn = get_db()
        try:
            conv = conn.execute("SELECT * FROM conversations WHERE id=?", (conv_id,)).fetchone()
            rows = conn.execute(
                "SELECT sender, content FROM messages WHERE conversation_id=? ORDER BY id ASC LIMIT 20",
                (conv_id,),
            ).fetchall()
        finally:
            conn.close()

    visitor_name = conv["visitor_name"] if conv else ""
    visitor_phone = conv["visitor_phone"] if conv else ""
    last_user_msg = next((r["content"] for r in reversed(rows) if r["sender"] == "visitor"), "")

    cfg = get_mistral_config()
    if not cfg["configured"]:
        time.sleep(0.45)
        return fallback_concierge_reply(last_user_msg, visitor_name, visitor_phone)

    context_note = f"\nVisitor context: Name='{visitor_name or 'Not provided yet'}', Phone='{visitor_phone or 'Not provided yet'}'."
    chat_messages = [{"role": "system", "content": SYSTEM_PROMPT + context_note}]
    for r in rows:
        role = "user" if r["sender"] == "visitor" else "assistant"
        if r["sender"] == "system":
            continue
        chat_messages.append({"role": role, "content": r["content"]})

    body = json.dumps(
        {
            "model": cfg["model"],
            "messages": chat_messages,
            "temperature": 0.3,
            "max_tokens": 280,
        }
    ).encode("utf-8")

    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Bearer {cfg['api_key']}",
        "User-Agent": "VishwasSandalwoodFarms-Concierge/1.0",
    }
    if "openrouter.ai" in cfg["url"]:
        headers["HTTP-Referer"] = "http://localhost:8080"
        headers["X-Title"] = "Vishwas Sandalwood Farms"

    req = urllib.request.Request(cfg["url"], data=body, headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=18) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            reply = data["choices"][0]["message"]["content"].strip()
            return reply
    except Exception as exc:
        print(f"[Mistral API warning] Falling back to local knowledge base: {exc}")
        return fallback_concierge_reply(last_user_msg, visitor_name, visitor_phone)


# ---------------------------------------------------------------------------
# Conversation Helpers
# ---------------------------------------------------------------------------
def get_or_create_conversation(conv_id: str | None) -> dict[str, Any]:
    now = iso_now()
    with db_lock:
        conn = get_db()
        try:
            if conv_id:
                row = conn.execute("SELECT * FROM conversations WHERE id=?", (conv_id,)).fetchone()
                if row:
                    return dict(row)
            new_id = conv_id if (conv_id and len(conv_id) >= 12) else secrets.token_hex(12)
            conn.execute(
                "INSERT INTO conversations (id, created_at, updated_at) VALUES (?, ?, ?)",
                (new_id, now, now),
            )
            st = compute_status()
            welcome = (
                "Namaste! Welcome to **Vishwas Sandalwood Farms**. Our Farm Stewardship Advisor is online (10:00 AM – 7:00 PM IST). How may we assist you with plot availability, yields, or scheduling a complimentary cab site visit?"
                if st["effective_handler"] == "human"
                else "Namaste! Welcome to **Vishwas Sandalwood Farms**. Our live advisor desk operates from **10:00 AM – 7:00 PM IST**; right now our **Mistral AI Farm Concierge** is here to answer your questions and reserve a morning callback."
            )
            conn.execute(
                "INSERT INTO messages (conversation_id, sender, content, created_at) VALUES (?, 'system', ?, ?)",
                (new_id, welcome, now),
            )
            conn.commit()
            row = conn.execute("SELECT * FROM conversations WHERE id=?", (new_id,)).fetchone()
            return dict(row)
        finally:
            conn.close()


def serialize_conversation(conv_id: str, include_messages: bool = True) -> dict[str, Any] | None:
    with db_lock:
        conn = get_db()
        try:
            conv = conn.execute("SELECT * FROM conversations WHERE id=?", (conv_id,)).fetchone()
            if not conv:
                return None
            out = dict(conv)
            if include_messages:
                msgs = conn.execute(
                    "SELECT id, conversation_id, sender, content, created_at FROM messages WHERE conversation_id=? ORDER BY id ASC",
                    (conv_id,),
                ).fetchall()
                out["messages"] = [dict(m) for m in msgs]
            else:
                last = conn.execute(
                    "SELECT sender, content, created_at FROM messages WHERE conversation_id=? ORDER BY id DESC LIMIT 1",
                    (conv_id,),
                ).fetchone()
                out["last_message"] = dict(last) if last else None
            out["routing"] = compute_status(out.get("mode_override", "default"))
            return out
        finally:
            conn.close()


def insert_message(conv_id: str, sender: str, content: str, increment_unread: bool = False) -> dict[str, Any]:
    now = iso_now()
    with db_lock:
        conn = get_db()
        try:
            cur = conn.execute(
                "INSERT INTO messages (conversation_id, sender, content, created_at) VALUES (?, ?, ?, ?)",
                (conv_id, sender, content, now),
            )
            if increment_unread:
                conn.execute(
                    "UPDATE conversations SET updated_at=?, unread_for_agent = unread_for_agent + 1 WHERE id=?",
                    (now, conv_id),
                )
            else:
                conn.execute(
                    "UPDATE conversations SET updated_at=? WHERE id=?",
                    (now, conv_id),
                )
            conn.commit()
            msg = {
                "id": cur.lastrowid,
                "conversation_id": conv_id,
                "sender": sender,
                "content": content,
                "created_at": now,
            }
        finally:
            conn.close()

    broadcast_visitor(conv_id, "message", msg)
    summary = serialize_conversation(conv_id, include_messages=False)
    broadcast_agent("message", {"message": msg, "conversation": summary})
    return msg


def trigger_ai_reply_async(conv_id: str) -> None:
    def worker() -> None:
        broadcast_visitor(conv_id, "typing", {"sender": "ai", "typing": True})
        try:
            reply = generate_mistral_reply(conv_id)
            insert_message(conv_id, "ai", reply, increment_unread=False)
        finally:
            broadcast_visitor(conv_id, "typing", {"sender": "ai", "typing": False})

    threading.Thread(target=worker, daemon=True).start()


# ---------------------------------------------------------------------------
# HTTP Request Handler
# ---------------------------------------------------------------------------
class AppHandler(SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def __init__(self, *args: Any, **kwargs: Any) -> None:
        super().__init__(*args, directory=str(BASE_DIR), **kwargs)

    def log_message(self, fmt: str, *args: Any) -> None:
        if self.path.startswith("/api/") and "events" in self.path:
            return
        super().log_message(fmt, *args)

    def send_json(self, status: int, data: Any) -> None:
        raw = json.dumps(data).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(raw)

    def read_json_body(self) -> dict[str, Any]:
        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0:
            return {}
        raw = self.rfile.read(length).decode("utf-8")
        return json.loads(raw) if raw else {}

    def require_agent_auth(self, parsed: urllib.parse.ParseResult) -> bool:
        auth = self.headers.get("Authorization", "")
        token = ""
        if auth.startswith("Bearer "):
            token = auth[7:].strip()
        else:
            qs = urllib.parse.parse_qs(parsed.query)
            token = (qs.get("token") or [""])[0]
        if not verify_agent_token(token):
            self.send_json(HTTPStatus.UNAUTHORIZED, {"error": "Unauthorized. Please enter Agent PIN."})
            return False
        return True

    def serve_sse(self, sub_list: list[queue.Queue[dict[str, Any]]]) -> None:
        self.close_connection = True
        q: queue.Queue[dict[str, Any]] = queue.Queue(maxsize=100)
        with sse_lock:
            sub_list.append(q)
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", "text/event-stream; charset=utf-8")
        self.send_header("Cache-Control", "no-cache, no-store")
        self.send_header("Connection", "keep-alive")
        self.end_headers()
        try:
            self.wfile.write(b": connected\n\n")
            self.wfile.flush()
            while True:
                try:
                    item = q.get(timeout=15)
                    chunk = f"event: {item['event']}\ndata: {json.dumps(item['data'])}\n\n".encode("utf-8")
                    self.wfile.write(chunk)
                    self.wfile.flush()
                except queue.Empty:
                    self.wfile.write(b": heartbeat\n\n")
                    self.wfile.flush()
        except (BrokenPipeError, ConnectionResetError, OSError):
            pass
        finally:
            with sse_lock:
                if q in sub_list:
                    sub_list.remove(q)

    def send_redirect(self, location: str) -> None:
        self.send_response(HTTPStatus.MOVED_PERMANENTLY)
        self.send_header("Location", location)
        self.send_header("Content-Length", "0")
        self.end_headers()

    def serve_html_file(self, html_file: Path, send_body: bool = True) -> None:
        raw = html_file.read_bytes()
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        if send_body:
            self.wfile.write(raw)

    def try_clean_page_route(self, parsed: urllib.parse.ParseResult, send_body: bool = True) -> bool:
        raw_path = parsed.path or "/"
        qs_suffix = f"?{parsed.query}" if parsed.query else ""

        # Redirect any /*.html request to its clean extensionless URL
        if raw_path.endswith(".html") and "/" not in raw_path.lstrip("/"):
            stem = raw_path.lstrip("/")[:-5]
            if (BASE_DIR / f"{stem}.html").is_file():
                clean_target = "/" if stem == "index" else f"/{stem}"
                self.send_redirect(f"{clean_target}{qs_suffix}")
                return True

        # Strip trailing slash on clean inner-page URLs so relative assets resolve from /
        if raw_path != "/" and raw_path.endswith("/"):
            trimmed = raw_path.rstrip("/")
            slug = trimmed.lstrip("/")
            if "/" not in slug and (BASE_DIR / f"{slug}.html").is_file():
                self.send_redirect(f"{trimmed}{qs_suffix}")
                return True

        if raw_path == "/":
            index_file = BASE_DIR / "index.html"
            if index_file.is_file():
                self.serve_html_file(index_file, send_body=send_body)
                return True
            return False

        slug = raw_path.lstrip("/")
        if slug and "/" not in slug and "." not in slug:
            candidate = BASE_DIR / f"{slug}.html"
            if candidate.is_file():
                self.serve_html_file(candidate, send_body=send_body)
                return True

        return False

    def do_HEAD(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        if self.try_clean_page_route(parsed, send_body=False):
            return
        super().do_HEAD()

    # ---- GET Routes ----
    def do_GET(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path.rstrip("/") or "/"

        if self.try_clean_page_route(parsed, send_body=True):
            return

        if path == "/api/chat/status":
            self.send_json(HTTPStatus.OK, compute_status())
            return

        if path == "/api/chat/session":
            qs = urllib.parse.parse_qs(parsed.query)
            sid = (qs.get("session_id") or [""])[0].strip()
            conv = get_or_create_conversation(sid or None)
            self.send_json(HTTPStatus.OK, serialize_conversation(conv["id"], include_messages=True))
            return

        if path.startswith("/api/chat/events/"):
            conv_id = path.split("/api/chat/events/", 1)[1]
            with sse_lock:
                sub_list = visitor_subscribers.setdefault(conv_id, [])
            self.serve_sse(sub_list)
            return

        if path == "/api/agent/overview":
            if not self.require_agent_auth(parsed):
                return
            with db_lock:
                conn = get_db()
                try:
                    rows = conn.execute("SELECT id FROM conversations ORDER BY updated_at DESC LIMIT 100").fetchall()
                finally:
                    conn.close()
            convs = [serialize_conversation(r["id"], include_messages=False) for r in rows]
            self.send_json(HTTPStatus.OK, {"status": compute_status(), "conversations": convs})
            return

        if path.startswith("/api/agent/conversations/"):
            if not self.require_agent_auth(parsed):
                return
            conv_id = path.split("/api/agent/conversations/", 1)[1]
            with db_lock:
                conn = get_db()
                try:
                    conn.execute("UPDATE conversations SET unread_for_agent=0 WHERE id=?", (conv_id,))
                    conn.commit()
                finally:
                    conn.close()
            data = serialize_conversation(conv_id, include_messages=True)
            if not data:
                self.send_json(HTTPStatus.NOT_FOUND, {"error": "Conversation not found"})
                return
            self.send_json(HTTPStatus.OK, data)
            return

        if path == "/api/agent/events":
            if not self.require_agent_auth(parsed):
                return
            self.serve_sse(agent_subscribers)
            return

        # Prevent exposing DB or env files via static handler
        if any(part.startswith(".") or part.endswith(".db") or part == "server.py" for part in Path(path).parts):
            self.send_error(HTTPStatus.FORBIDDEN, "Access denied")
            return

        super().do_GET()

    # ---- POST Routes ----
    def do_POST(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path.rstrip("/")
        body = self.read_json_body()

        if path == "/api/chat/message":
            sid = str(body.get("session_id") or "").strip()
            content = str(body.get("content") or "").strip()
            if not content:
                self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Message cannot be empty"})
                return
            conv = get_or_create_conversation(sid or None)
            conv_id = conv["id"]

            # Auto-detect phone/name shared inline inside message text
            det_name, det_phone = extract_phone_and_name(content)
            if det_name or det_phone:
                with db_lock:
                    conn = get_db()
                    try:
                        if det_name and not conv.get("visitor_name"):
                            conn.execute("UPDATE conversations SET visitor_name=? WHERE id=?", (det_name, conv_id))
                        if det_phone and not conv.get("visitor_phone"):
                            conn.execute("UPDATE conversations SET visitor_phone=? WHERE id=?", (det_phone, conv_id))
                        conn.commit()
                    finally:
                        conn.close()

            st = compute_status(conv.get("mode_override", "default"))
            is_human = st["effective_handler"] == "human"
            msg = insert_message(conv_id, "visitor", content, increment_unread=True)

            if not is_human:
                trigger_ai_reply_async(conv_id)

            self.send_json(HTTPStatus.OK, {"message": msg, "routing": st, "session_id": conv_id})
            return

        if path == "/api/chat/lead":
            sid = str(body.get("session_id") or "").strip()
            name = str(body.get("visitor_name") or "").strip()
            phone = str(body.get("visitor_phone") or "").strip()
            plot = str(body.get("plot_interest") or "").strip()
            conv = get_or_create_conversation(sid or None)
            conv_id = conv["id"]
            with db_lock:
                conn = get_db()
                try:
                    conn.execute(
                        """
                        UPDATE conversations
                        SET visitor_name = COALESCE(NULLIF(?, ''), visitor_name),
                            visitor_phone = COALESCE(NULLIF(?, ''), visitor_phone),
                            plot_interest = COALESCE(NULLIF(?, ''), plot_interest),
                            updated_at = ?
                        WHERE id = ?
                        """,
                        (name, phone, plot, iso_now(), conv_id),
                    )
                    conn.commit()
                finally:
                    conn.close()
            updated = serialize_conversation(conv_id, include_messages=False)
            broadcast_agent("conversation_updated", updated)
            self.send_json(HTTPStatus.OK, updated)
            return

        if path == "/api/agent/login":
            pin = str(body.get("pin") or "").strip()
            if pin != AGENT_PIN:
                self.send_json(HTTPStatus.UNAUTHORIZED, {"error": "Invalid Agent PIN"})
                return
            self.send_json(HTTPStatus.OK, {"token": create_agent_token(), "status": compute_status()})
            return

        if path == "/api/agent/settings":
            if not self.require_agent_auth(parsed):
                return
            mode = str(body.get("routing_mode") or "auto").strip()
            set_routing_mode(mode)
            st = compute_status()
            broadcast_agent("status_changed", st)
            with sse_lock:
                all_cids = list(visitor_subscribers.keys())
            for cid in all_cids:
                conv_data = serialize_conversation(cid, include_messages=False)
                if conv_data:
                    broadcast_visitor(cid, "routing", conv_data["routing"])
            self.send_json(HTTPStatus.OK, st)
            return

        if path == "/api/agent/reply":
            if not self.require_agent_auth(parsed):
                return
            conv_id = str(body.get("conversation_id") or "").strip()
            content = str(body.get("content") or "").strip()
            if not conv_id or not content:
                self.send_json(HTTPStatus.BAD_REQUEST, {"error": "conversation_id and content required"})
                return
            with db_lock:
                conn = get_db()
                try:
                    conn.execute("UPDATE conversations SET unread_for_agent=0 WHERE id=?", (conv_id,))
                    conn.commit()
                finally:
                    conn.close()
            msg = insert_message(conv_id, "agent", content, increment_unread=False)
            self.send_json(HTTPStatus.OK, {"message": msg})
            return

        if path == "/api/agent/conversation-update":
            if not self.require_agent_auth(parsed):
                return
            conv_id = str(body.get("conversation_id") or "").strip()
            if not conv_id:
                self.send_json(HTTPStatus.BAD_REQUEST, {"error": "conversation_id required"})
                return
            with db_lock:
                conn = get_db()
                try:
                    row = conn.execute("SELECT * FROM conversations WHERE id=?", (conv_id,)).fetchone()
                    if not row:
                        self.send_json(HTTPStatus.NOT_FOUND, {"error": "Not found"})
                        return
                    cur = dict(row)
                    conn.execute(
                        """
                        UPDATE conversations
                        SET visitor_name=?, visitor_phone=?, plot_interest=?, agent_notes=?, mode_override=?, updated_at=?
                        WHERE id=?
                        """,
                        (
                            body.get("visitor_name", cur["visitor_name"]),
                            body.get("visitor_phone", cur["visitor_phone"]),
                            body.get("plot_interest", cur["plot_interest"]),
                            body.get("agent_notes", cur["agent_notes"]),
                            body.get("mode_override", cur["mode_override"]),
                            iso_now(),
                            conv_id,
                        ),
                    )
                    conn.commit()
                finally:
                    conn.close()
            updated = serialize_conversation(conv_id, include_messages=True)
            broadcast_agent("conversation_updated", serialize_conversation(conv_id, include_messages=False))
            if updated:
                broadcast_visitor(conv_id, "routing", updated["routing"])
            self.send_json(HTTPStatus.OK, updated)
            return

        if path == "/api/agent/ai-suggest":
            if not self.require_agent_auth(parsed):
                return
            conv_id = str(body.get("conversation_id") or "").strip()
            if not conv_id:
                self.send_json(HTTPStatus.BAD_REQUEST, {"error": "conversation_id required"})
                return
            draft = generate_mistral_reply(conv_id)
            self.send_json(HTTPStatus.OK, {"draft": draft})
            return

        self.send_json(HTTPStatus.NOT_FOUND, {"error": "Endpoint not found"})


def main() -> None:
    mimetypes.add_type("image/webp", ".webp")
    ThreadingHTTPServer.allow_reuse_address = True
    server = ThreadingHTTPServer(("0.0.0.0", PORT), AppHandler)
    print(f"Vishwas Sandalwood Farms server running on http://localhost:{PORT}")
    print(f"  -> Landing Page:  http://localhost:{PORT}/")
    print(f"  -> Agent Console: http://localhost:{PORT}/agent  (Default PIN: {AGENT_PIN})")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
