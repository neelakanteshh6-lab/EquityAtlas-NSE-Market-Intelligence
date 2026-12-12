import time
import re
import pandas as pd
import yfinance as yf
from database import SessionLocal, init_db, Sector, Subsector, Stock

# Exact 12 Sectors Structure
TWELVE_SECTORS = [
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
    "Diversified & Others"
]

def slugify(text: str) -> str:
    return re.sub(r'[^a-z0-9]+', '-', text.lower()).strip('-')

def get_or_create_subsector(db, sector_name: str, subsector_name: str):
    if sector_name not in TWELVE_SECTORS:
        sector_name = "Diversified & Others"
    if not subsector_name:
        subsector_name = "General Equities"

    sector = db.query(Sector).filter(Sector.name == sector_name).first()
    subsector = (
        db.query(Subsector)
        .filter(Subsector.name == subsector_name, Subsector.sector_id == sector.id)
        .first()
    )
    if not subsector:
        subsector = Subsector(
            name=subsector_name,
            slug=slugify(f"{sector_name}-{subsector_name}"),
            sector_id=sector.id
        )
        db.add(subsector)
        db.commit()
        db.refresh(subsector)
    return subsector

def run_ingestion(limit=None):
    init_db()
    db = SessionLocal()

    # 1. Seed the 12 Sectors
    for s_name in TWELVE_SECTORS:
        if not db.query(Sector).filter(Sector.name == s_name).first():
            db.add(Sector(name=s_name, slug=slugify(s_name)))
    db.commit()

    # 2. Load NSE CSV (Filter EQ series only)
    df = pd.read_csv("data/EQUITY_L.csv")
    df.columns = [c.strip() for c in df.columns]
    if "SERIES" in df.columns:
        df = df[df["SERIES"].str.strip() == "EQ"]

    if limit:
        df = df.head(limit)

    total = len(df)
    print(f"Starting ingestion for {total} NSE stocks...")

    for idx, row in df.iterrows():
        nse_sym = str(row["SYMBOL"]).strip()
        yf_sym = f"{nse_sym}.NS"
        company_name = str(row.get("NAME OF COMPANY", nse_sym)).strip()

        try:
            ticker = yf.Ticker(yf_sym)
            info = ticker.info

            raw_sector = info.get("sector") or "Diversified & Others"
            raw_subsector = info.get("industry") or "General Equities"
            price = info.get("currentPrice") or info.get("regularMarketPrice")
            prev_close = info.get("previousClose") or info.get("regularMarketPreviousClose")
            mcap = info.get("marketCap")
            pe = info.get("trailingPE")
            day_high = info.get("dayHigh")
            day_low = info.get("dayLow")

            subsector = get_or_create_subsector(db, raw_sector, raw_subsector)

            stock = db.query(Stock).filter(Stock.symbol == yf_sym).first()
            if not stock:
                stock = Stock(symbol=yf_sym, nse_symbol=nse_sym)

            stock.company_name = info.get("shortName") or company_name
            stock.subsector_id = subsector.id
            stock.last_price = price
            stock.prev_close = prev_close
            stock.market_cap = mcap
            stock.pe_ratio = pe
            stock.day_high = day_high
            stock.day_low = day_low

            db.add(stock)
            db.commit()
            print(f"[{idx+1}/{total}] {yf_sym} -> {subsector.sector.name} | {subsector.name} | ₹{price}")

        except Exception as e:
            print(f"[{idx+1}/{total}] Skipped {yf_sym}: {e}")

        # Respect Yahoo Finance rate limits
        time.sleep(0.4)

    db.close()
    print("Database ingestion complete!")

if __name__ == "__main__":
    # TIP: Test with limit=100 first (takes ~45 seconds), then change to limit=None for all ~2,000 NSE stocks!
    run_ingestion(limit=None)