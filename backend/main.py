import json
import logging
import os
import re
import urllib.request
import urllib.parse
from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy import or_
from sqlalchemy.orm import Session
import yfinance as yf
from database import SessionLocal, init_db, Sector, Stock, User, WatchlistItem
from auth import get_password_hash, verify_password, create_access_token, get_current_user

logger = logging.getLogger("equityatlas")

init_db()
try:
    _db = SessionLocal()
    if _db.query(Sector).count() == 0:
        sector_names = [
            "Financial Services",
            "Technology",
            "Healthcare",
            "Consumer Cyclical",
            "Consumer Defensive",
            "Industrials",
            "Energy",
            "Basic Materials",
            "Communication Services",
            "Utilities",
            "Real Estate",
            "Diversified & Others",
        ]
        for sector_name in sector_names:
            slug = re.sub(r"[^a-z0-9]+", "-", sector_name.lower()).strip("-")
            _db.add(Sector(name=sector_name, slug=slug))
        _db.commit()
    if not os.environ.get("VERCEL") and not _db.query(User).filter(
        User.email == "demo@equityatlas.in"
    ).first():
        _db.add(
            User(
                full_name="Demo Investor",
                email="demo@equityatlas.in",
                hashed_password=get_password_hash("123456"),
            )
        )
        _db.commit()
except Exception:
    logger.exception("Failed to initialize the database")
    raise
finally:
    if "_db" in locals():
        _db.close()

app = FastAPI(title="EquityAtlas API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "EquityAtlas NSE API"}


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


class RegisterRequest(BaseModel):
    full_name: str
    email: str
    password: str


class LoginRequest(BaseModel):
    email: str
    password: str


class ChatRequest(BaseModel):
    message: str


def query_free_knowledge_apis(user_question: str) -> str:
    """
    Dynamically queries two 100% free, zero-API-key internet APIs:
    1. DuckDuckGo Instant Answer API
    2. Wikipedia Search + Summary REST API
    """
    headers = {"User-Agent": "EquityAtlasMarketBot/2.0"}

    clean_q = re.sub(
        r"^(what is|what are|tell me|explain|define|how does|how do|meaning of|difference between)\s+",
        "",
        user_question.strip(),
        flags=re.IGNORECASE,
    ).strip(" ?.!")

    # API 1: DuckDuckGo Instant Answer API (Free, No Key)
    try:
        ddg_url = f"https://api.duckduckgo.com/?q={urllib.parse.quote(clean_q + ' finance')}&format=json&no_html=1&skip_disambig=1"
        req = urllib.request.Request(ddg_url, headers=headers)
        with urllib.request.urlopen(req, timeout=4) as resp:
            ddg_data = json.loads(resp.read().decode("utf-8"))
            abstract = ddg_data.get("AbstractText", "").strip()
            if abstract and len(abstract) > 40:
                sentences = abstract.split(". ")
                ans = ". ".join(sentences[:3]).strip()
                return ans if ans.endswith(".") else ans + "."
    except Exception:
        pass

    # API 2: Wikipedia Search API -> Summary REST API (Free, No Key)
    try:
        search_query = urllib.parse.quote(f"{clean_q} finance investment")
        search_url = f"https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch={search_query}&format=json&srlimit=1"
        req = urllib.request.Request(search_url, headers=headers)
        with urllib.request.urlopen(req, timeout=4) as resp:
            search_data = json.loads(resp.read().decode("utf-8"))
            hits = search_data.get("query", {}).get("search", [])
            if hits:
                best_title = hits[0]["title"]
                summary_url = f"https://en.wikipedia.org/api/rest_v1/page/summary/{urllib.parse.quote(best_title.replace(' ', '_'))}"
                s_req = urllib.request.Request(summary_url, headers=headers)
                with urllib.request.urlopen(s_req, timeout=4) as s_resp:
                    s_data = json.loads(s_resp.read().decode("utf-8"))
                    extract = s_data.get("extract", "").strip()
                    if extract:
                        sentences = extract.split(". ")
                        ans = ". ".join(sentences[:3]).strip()
                        return ans if ans.endswith(".") else ans + "."
    except Exception:
        pass

    return ""


@app.post("/api/auth/register")
def register_user(req: RegisterRequest, db: Session = Depends(get_db)):
    clean_email = req.email.lower().strip()
    existing = db.query(User).filter(User.email == clean_email).first()
    if existing:
        raise HTTPException(
            status_code=400,
            detail="Account already exists with this email. Please log in instead.",
        )
    if len(req.password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters.")

    new_user = User(
        full_name=req.full_name.strip(),
        email=clean_email,
        hashed_password=get_password_hash(req.password),
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return {"message": "Registration successful! Please log in."}


@app.post("/api/auth/login")
def login_user(req: LoginRequest, db: Session = Depends(get_db)):
    clean_email = req.email.lower().strip()
    user = db.query(User).filter(User.email == clean_email).first()
    if not user or not verify_password(req.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid email or password.")

    token = create_access_token(data={"sub": user.email})
    return {
        "access_token": str(token),
        "token_type": "bearer",
        "user": {
            "full_name": user.full_name,
            "email": user.email,
        },
    }


@app.post("/api/chat")
def market_chatbot(
    req: ChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    msg = req.message.strip()
    q = msg.lower()

    if not q:
        return {"reply": "Ask me any investment, financial, or NSE stock market question!"}

    # 1. Greetings
    if q in {"hi", "hello", "hey", "help"} or "what can you do" in q:
        return {
            "reply": (
                f"Hi {current_user.full_name}! I pull live answers directly from your SQLite NSE database, Yahoo Finance, and public financial APIs.\n\n"
                "Ask me anything:\n"
                "• Live Indices: 'How is Nifty 50 or Sensex doing?'\n"
                "• Stock Analysis & News: 'Tell me about TCS', 'ROI of INFY', 'News on RELIANCE'\n"
                "• SQLite Screener: 'Top gainers', 'Top losers', 'Lowest P/E stocks', 'Stocks under 500'\n"
                "• Sector Data: 'Subsectors in Technology' or 'List all sectors'\n"
                "• Any Finance Topic: 'How does compounding work?', 'What is EBITDA?', 'Explain mutual funds'"
            )
        }

    # 2. Live Indian Market Indices (NIFTY 50, SENSEX, NIFTY BANK via yfinance)
    if any(idx in q for idx in ["nifty", "sensex", "market today", "index", "indices"]):
        indices = [
            ("NIFTY 50", "^NSEI"),
            ("BSE SENSEX", "^BSESN"),
            ("NIFTY BANK", "^NSEBANK"),
        ]
        lines = []
        for label, sym in indices:
            try:
                fast = yf.Ticker(sym).fast_info
                price = getattr(fast, "last_price", None)
                prev = getattr(fast, "previous_close", None)
                if price and prev:
                    diff = price - prev
                    pct = (diff / prev) * 100
                    sign = "+" if diff >= 0 else ""
                    lines.append(f"• {label}: {price:,.2f} ({sign}{diff:.2f} / {sign}{pct:.2f}%)")
            except Exception:
                continue
        if lines:
            return {"reply": "Live Indian Market Indices:\n\n" + "\n".join(lines)}

    # 3. Dynamic SQLite Query: Specific Sector & Subsectors Lookup
    all_sectors = db.query(Sector).all()
    for sec in all_sectors:
        if sec.name.lower() in q:
            sub_lines = [f"• {sub.name} ({len(sub.stocks)} stocks)" for sub in sec.subsectors]
            total = sum(len(sub.stocks) for sub in sec.subsectors)
            return {
                "reply": f"{sec.name} Sector ({total} total stocks across {len(sec.subsectors)} subsectors):\n\n"
                + "\n".join(sub_lines)
            }

    # 4. Dynamic SQLite Query: List All 12 Sectors
    if "sector" in q and any(w in q for w in ["list", "all", "show", "how many", "what are"]):
        lines = [f"• {s.name} ({sum(len(sub.stocks) for sub in s.subsectors)} stocks)" for s in all_sectors]
        return {"reply": "All 12 NSE Sectors in your SQLite Database:\n\n" + "\n".join(lines)}

    # 5. Dynamic SQLite Query: Top Gainers
    if "gainer" in q or "positive" in q or "top performing" in q:
        stocks = (
            db.query(Stock)
            .filter(Stock.last_price.isnot(None), Stock.prev_close.isnot(None), Stock.prev_close > 0)
            .all()
        )
        ranked = sorted(
            stocks,
            key=lambda s: ((s.last_price - s.prev_close) / s.prev_close) * 100,
            reverse=True,
        )[:5]
        if ranked:
            lines = [
                f"• {s.nse_symbol}: ₹{s.last_price:,.2f} (+{((s.last_price - s.prev_close) / s.prev_close) * 100:.2f}%)"
                for s in ranked
            ]
            return {"reply": "Top 5 NSE Gainers (Live SQLite Data):\n\n" + "\n".join(lines)}

    # 6. Dynamic SQLite Query: Top Losers
    if "loser" in q or "negative" in q or "falling" in q or "drop" in q:
        stocks = (
            db.query(Stock)
            .filter(Stock.last_price.isnot(None), Stock.prev_close.isnot(None), Stock.prev_close > 0)
            .all()
        )
        ranked = sorted(
            stocks,
            key=lambda s: ((s.last_price - s.prev_close) / s.prev_close) * 100,
        )[:5]
        if ranked:
            lines = [
                f"• {s.nse_symbol}: ₹{s.last_price:,.2f} ({((s.last_price - s.prev_close) / s.prev_close) * 100:.2f}%)"
                for s in ranked
            ]
            return {"reply": "Top 5 NSE Losers (Live SQLite Data):\n\n" + "\n".join(lines)}

    # 7. Dynamic SQLite Query: Lowest P/E (Undervalued) Stocks
    if "lowest p/e" in q or "low pe" in q or "undervalued" in q or "cheap valuation" in q:
        low_pe_stocks = (
            db.query(Stock)
            .filter(Stock.pe_ratio.isnot(None), Stock.pe_ratio > 0, Stock.last_price.isnot(None))
            .order_by(Stock.pe_ratio.asc())
            .limit(5)
            .all()
        )
        if low_pe_stocks:
            lines = [
                f"• {s.nse_symbol} ({s.company_name}): ₹{s.last_price:,.2f} | P/E: {s.pe_ratio:.2f}"
                for s in low_pe_stocks
            ]
            return {"reply": "Top 5 Lowest P/E Stocks in EquityAtlas:\n\n" + "\n".join(lines)}

    # 8. Dynamic SQLite Query: Stocks Under a Given Price (e.g., "stocks under 500")
    if "under" in q or "below" in q:
        nums = [float(value) for value in re.findall(r"(?:₹)?\d+(?:\.\d+)?", q)]
        if nums:
            limit_price = nums[0]
            matches = (
                db.query(Stock)
                .filter(Stock.last_price.isnot(None), Stock.last_price <= limit_price)
                .order_by(Stock.last_price.desc())
                .limit(6)
                .all()
            )
            if matches:
                lines = [f"• {s.nse_symbol} ({s.company_name}): ₹{s.last_price:,.2f}" for s in matches]
                return {"reply": f"NSE Stocks priced under ₹{limit_price:,.0f}:\n\n" + "\n".join(lines)}

    # 9. Dynamic Stock Lookup in SQLite + Live Yahoo Finance Fundamentals & News
    stop_words = {
        "what", "is", "the", "price", "of", "tell", "me", "about", "check", "stock",
        "share", "live", "for", "show", "roi", "roe", "roa", "pe", "ratio", "market",
        "cap", "dividend", "yield", "give", "find", "return", "on", "investment", "equity",
        "meaning", "define", "explain", "how", "to", "in", "a", "an", "news", "latest",
        "company", "business", "does", "do", "summary",
    }
    raw_tokens = [w.strip("?.!,\"'()") for w in msg.split()]
    candidate_symbols = [
        w.upper() for w in raw_tokens if w.lower() not in stop_words and len(w) >= 2
    ]

    matched_stock = None
    for kw in candidate_symbols:
        matched_stock = db.query(Stock).filter(Stock.nse_symbol == kw).first()
        if matched_stock:
            break
    if not matched_stock:
        for kw in candidate_symbols:
            if len(kw) >= 4:
                matched_stock = db.query(Stock).filter(Stock.company_name.ilike(f"%{kw}%")).first()
                if matched_stock:
                    break

    if matched_stock:
        try:
            ticker = yf.Ticker(matched_stock.symbol)
            fast = ticker.fast_info
            info = ticker.info or {}

            live = round(float(fast.last_price), 2) if getattr(fast, "last_price", None) else matched_stock.last_price
            prev = round(float(fast.previous_close), 2) if getattr(fast, "previous_close", None) else matched_stock.prev_close

            if live:
                matched_stock.last_price = live
                db.commit()

            if "news" in q or "headline" in q:
                news_items = getattr(ticker, "news", []) or []
                if news_items:
                    headlines = []
                    for item in news_items[:4]:
                        content = item.get("content", item)
                        title = content.get("title") or item.get("title")
                        if title:
                            headlines.append(f"• {title}")
                    if headlines:
                        return {
                            "reply": f"Latest News for {matched_stock.company_name} ({matched_stock.nse_symbol}):\n\n"
                            + "\n".join(headlines)
                        }

            change_str = ""
            if live and prev and prev > 0:
                diff = live - prev
                pct = (diff / prev) * 100
                sign = "+" if diff >= 0 else ""
                change_str = f" ({sign}₹{diff:.2f} / {sign}{pct:.2f}%)"

            roe = info.get("returnOnEquity")
            roa = info.get("returnOnAssets")
            div_yield = info.get("dividendYield")
            mcap = info.get("marketCap") or matched_stock.market_cap
            pe = info.get("trailingPE") or matched_stock.pe_ratio
            high_52 = info.get("fiftyTwoWeekHigh")
            low_52 = info.get("fiftyTwoWeekLow")
            summary = info.get("longBusinessSummary", "")

            pe_text = f"{pe:.2f}" if isinstance(pe, (int, float)) else "N/A"
            mcap_text = f"₹{(mcap / 1e7):,.0f} Cr" if isinstance(mcap, (int, float)) else "N/A"
            roe_text = f"{roe * 100:.2f}%" if isinstance(roe, (int, float)) else "N/A"
            roa_text = f"{roa * 100:.2f}%" if isinstance(roa, (int, float)) else "N/A"
            div_text = f"{div_yield * 100:.2f}%" if isinstance(div_yield, (int, float)) else "N/A"
            range_text = (
                f"₹{low_52:,.2f} – ₹{high_52:,.2f}"
                if isinstance(low_52, (int, float)) and isinstance(high_52, (int, float))
                else "N/A"
            )

            short_about = ""
            if summary and any(w in q for w in ["about", "business", "does", "summary", "profile"]):
                short_about = "\n\nAbout: " + ". ".join(summary.split(". ")[:2]) + "."

            return {
                "reply": (
                    f"{matched_stock.company_name} (NSE: {matched_stock.nse_symbol})\n"
                    f"• Sector: {matched_stock.subsector.sector.name} ({matched_stock.subsector.name})\n"
                    f"• Live Price: ₹{live:,.2f}{change_str}\n"
                    f"• Return on Equity (ROE / ROI): {roe_text}\n"
                    f"• Return on Assets (ROA): {roa_text}\n"
                    f"• Market Cap: {mcap_text}\n"
                    f"• Trailing P/E Ratio: {pe_text}\n"
                    f"• Dividend Yield: {div_text}\n"
                    f"• 52-Week Range: {range_text}"
                    f"{short_about}"
                )
            }
        except Exception:
            return {
                "reply": (
                    f"{matched_stock.company_name} (NSE: {matched_stock.nse_symbol})\n"
                    f"• Sector: {matched_stock.subsector.sector.name}\n"
                    f"• Last Recorded Price: ₹{matched_stock.last_price:,.2f}"
                )
            }

    # 10. Investment-Only Guardrail + Dynamic Free API Search
    investment_keywords = {
        "stock", "share", "invest", "investment", "investing", "investor", "equity",
        "equities", "nse", "bse", "nifty", "sensex", "mutual", "fund", "etf", "bond",
        "debenture", "portfolio", "diversification", "compounding", "valuation",
        "balance sheet", "revenue", "profit", "margin", "debt", "asset", "liability",
        "broker", "demat", "trading", "intraday", "swing", "candlestick", "volume",
        "volatility", "beta", "alpha", "capital", "wealth", "tax", "capital gain",
        "bluechip", "penny", "index", "yield", "roi", "roe", "roa", "eps", "ebitda",
        "sip", "ipo", "bull", "bear", "inflation", "dividend", "p/e", "pe ratio",
        "market cap", "hedging", "derivative", "option", "future", "commodit", "gold",
        "reit", "fii", "dii", "sebi", "rbi", "interest rate", "repo rate", "gdp",
        "recession", "liquidity", "solvency", "leverage", "amortization", "depreciation",
    }

    if not any(kw in q for kw in investment_keywords):
        return {
            "reply": (
                "I am dedicated strictly to investments, personal finance, and the NSE stock market. "
                "Please ask an investment-related question—such as stock analysis, Nifty/Sensex levels, ROI, market cap, SIP, or sector trends!"
            )
        }

    dynamic_answer = query_free_knowledge_apis(msg)
    if dynamic_answer:
        return {"reply": dynamic_answer}

    return {
        "reply": (
            "I couldn't find an exact match for that term. Try asking about a specific NSE ticker "
            "(like 'TCS', 'INFY', 'HDFCBANK') or any financial concept like 'EBITDA', 'Compounding', 'SIP', 'Market Cap', or 'Nifty 50'."
        )
    }


@app.get("/api/sectors")
def get_all_sectors(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    _ = current_user
    sectors = db.query(Sector).all()
    result = []
    for sec in sectors:
        stock_count = sum(len(sub.stocks) for sub in sec.subsectors)
        result.append({
            "id": sec.id,
            "name": sec.name,
            "slug": sec.slug,
            "subsector_count": len(sec.subsectors),
            "stock_count": stock_count,
        })
    return result


@app.get("/api/sectors/{slug}")
def get_sector_detail(slug: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    _ = current_user
    sector = db.query(Sector).filter(Sector.slug == slug).first()
    if not sector:
        raise HTTPException(status_code=404, detail="Sector not found")

    subsectors_data = []
    for sub in sector.subsectors:
        stocks_list = [
            {
                "symbol": st.symbol,
                "nse_symbol": st.nse_symbol,
                "company_name": st.company_name,
                "last_price": st.last_price,
                "prev_close": st.prev_close,
                "market_cap": st.market_cap,
                "pe_ratio": st.pe_ratio,
            }
            for st in sub.stocks
        ]
        subsectors_data.append({
            "id": sub.id,
            "name": sub.name,
            "slug": sub.slug,
            "stocks": stocks_list,
        })

    return {
        "id": sector.id,
        "name": sector.name,
        "slug": sector.slug,
        "subsectors": subsectors_data,
    }


@app.post("/api/sectors/{slug}/refresh-live")
def refresh_sector_live_prices(
    slug: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _ = current_user
    sector = db.query(Sector).filter(Sector.slug == slug).first()
    if not sector:
        raise HTTPException(status_code=404, detail="Sector not found")

    all_stocks = [st for sub in sector.subsectors for st in sub.stocks]
    if not all_stocks:
        return {"updated": 0}

    symbols = [st.symbol for st in all_stocks]

    data = yf.download(
        tickers=symbols,
        period="5d",
        interval="1d",
        group_by="ticker",
        progress=False,
        threads=True,
    )

    updated_count = 0
    for st in all_stocks:
        try:
            df_sym = data if len(symbols) == 1 else data[st.symbol]
            closes = df_sym["Close"].dropna()
            if len(closes) >= 1:
                st.last_price = round(float(closes.iloc[-1]), 2)
                if len(closes) >= 2:
                    st.prev_close = round(float(closes.iloc[-2]), 2)
                updated_count += 1
        except Exception:
            continue

    db.commit()
    return {"updated": updated_count}


@app.get("/api/search")
def search_stocks(q: str = "", db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    _ = current_user
    if not q.strip():
        return []
    term = f"%{q.strip()}%"
    matches = (
        db.query(Stock)
        .filter(
            or_(
                Stock.symbol.ilike(term),
                Stock.nse_symbol.ilike(term),
                Stock.company_name.ilike(term),
            )
        )
        .limit(8)
        .all()
    )
    return [
        {
            "symbol": st.symbol,
            "nse_symbol": st.nse_symbol,
            "company_name": st.company_name,
            "sector": st.subsector.sector.name,
            "last_price": st.last_price,
        }
        for st in matches
    ]


@app.get("/api/stocks/{symbol}")
def get_live_stock_detail(symbol: str, period: str = "6mo", db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    _ = current_user
    stock = db.query(Stock).filter(Stock.symbol == symbol).first()
    if not stock:
        raise HTTPException(status_code=404, detail="Stock not found")

    ticker = yf.Ticker(symbol)
    hist = ticker.history(period=period)
    fast = ticker.fast_info

    live_price = round(float(fast.last_price), 2) if getattr(fast, "last_price", None) else stock.last_price
    prev_close = round(float(fast.previous_close), 2) if getattr(fast, "previous_close", None) else stock.prev_close

    if live_price:
        stock.last_price = live_price
        db.commit()

    chart_data = [
        {"date": idx.strftime("%Y-%m-%d"), "close": round(float(row["Close"]), 2)}
        for idx, row in hist.iterrows()
    ]

    return {
        "symbol": stock.symbol,
        "nse_symbol": stock.nse_symbol,
        "company_name": stock.company_name,
        "sector": stock.subsector.sector.name,
        "sector_slug": stock.subsector.sector.slug,
        "subsector": stock.subsector.name,
        "live_price": live_price,
        "prev_close": prev_close,
        "market_cap": stock.market_cap,
        "pe_ratio": stock.pe_ratio,
        "day_high": round(float(fast.day_high), 2) if getattr(fast, "day_high", None) else stock.day_high,
        "day_low": round(float(fast.day_low), 2) if getattr(fast, "day_low", None) else stock.day_low,
        "chart": chart_data,
    }


@app.get("/api/watchlist")
def get_watchlist(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    items = db.query(WatchlistItem).filter(WatchlistItem.user_id == current_user.id).all()
    symbols = [item.stock_symbol for item in items]
    stocks = db.query(Stock).filter(Stock.symbol.in_(symbols)).all() if symbols else []
    return [
        {
            "symbol": st.symbol,
            "nse_symbol": st.nse_symbol,
            "company_name": st.company_name,
            "sector": st.subsector.sector.name,
            "last_price": st.last_price,
            "prev_close": st.prev_close,
            "pe_ratio": st.pe_ratio,
            "market_cap": st.market_cap,
        }
        for st in stocks
    ]


@app.post("/api/watchlist/{symbol}")
def add_to_watchlist(symbol: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    stock = db.query(Stock).filter(Stock.symbol == symbol).first()
    if not stock:
        raise HTTPException(status_code=404, detail="Stock not found")
    exists = (
        db.query(WatchlistItem)
        .filter(WatchlistItem.user_id == current_user.id, WatchlistItem.stock_symbol == symbol)
        .first()
    )
    if not exists:
        db.add(WatchlistItem(user_id=current_user.id, stock_symbol=symbol))
        db.commit()
    return {"message": f"{stock.nse_symbol} added to watchlist"}


@app.delete("/api/watchlist/{symbol}")
def remove_from_watchlist(symbol: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    item = (
        db.query(WatchlistItem)
        .filter(WatchlistItem.user_id == current_user.id, WatchlistItem.stock_symbol == symbol)
        .first()
    )
    if item:
        db.delete(item)
        db.commit()
    return {"message": "Removed from watchlist"}


@app.get("/api/sectors-comparison")
def compare_all_sectors(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    _ = current_user
    sectors = db.query(Sector).all()
    comparison = []
    for sec in sectors:
        stocks = [st for sub in sec.subsectors for st in sub.stocks]
        valid_pe = [st.pe_ratio for st in stocks if st.pe_ratio and st.pe_ratio > 0]
        changes = [
            ((st.last_price - st.prev_close) / st.prev_close) * 100
            for st in stocks
            if st.last_price and st.prev_close and st.prev_close > 0
        ]
        total_mcap_cr = sum((st.market_cap or 0) / 1e7 for st in stocks)
        comparison.append({
            "sector": sec.name,
            "slug": sec.slug,
            "stock_count": len(stocks),
            "avg_pe": round(sum(valid_pe) / len(valid_pe), 2) if valid_pe else 0,
            "avg_change_pct": round(sum(changes) / len(changes), 2) if changes else 0,
            "total_mcap_cr": round(total_mcap_cr, 0),
        })
    return comparison