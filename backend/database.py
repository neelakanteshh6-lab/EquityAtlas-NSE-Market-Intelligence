import os
import shutil
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
SOURCE_DB = os.path.join(BASE_DIR, "equityatlas.db")

if os.environ.get("VERCEL"):
    DB_PATH = "/tmp/equityatlas.db"
    if not os.path.exists(DB_PATH) and os.path.exists(SOURCE_DB):
        shutil.copy2(SOURCE_DB, DB_PATH)
else:
    DB_PATH = SOURCE_DB

SQLALCHEMY_DATABASE_URL = f"sqlite:///{DB_PATH}"

engine = create_engine(
    SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False}
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

from sqlalchemy import create_engine, Column, Integer, String, Float, ForeignKey, DateTime
from sqlalchemy.orm import declarative_base, sessionmaker, relationship
from datetime import datetime

DATABASE_URL = "sqlite:///./equityatlas.db"

engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

class Sector(Base):
    __tablename__ = "sectors"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, index=True)
    slug = Column(String, unique=True, index=True)
    subsectors = relationship("Subsector", back_populates="sector")

class Subsector(Base):
    __tablename__ = "subsectors"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True)
    slug = Column(String, index=True)
    sector_id = Column(Integer, ForeignKey("sectors.id"))
    sector = relationship("Sector", back_populates="subsectors")
    stocks = relationship("Stock", back_populates="subsector")

class Stock(Base):
    __tablename__ = "stocks"
    symbol = Column(String, primary_key=True, index=True)      # e.g., RELIANCE.NS
    nse_symbol = Column(String, index=True)                    # e.g., RELIANCE
    company_name = Column(String)
    subsector_id = Column(Integer, ForeignKey("subsectors.id"))
    last_price = Column(Float, nullable=True)
    prev_close = Column(Float, nullable=True)
    market_cap = Column(Float, nullable=True)
    pe_ratio = Column(Float, nullable=True)
    day_high = Column(Float, nullable=True)
    day_low = Column(Float, nullable=True)
    updated_at = Column(DateTime, default=datetime.utcnow)
    subsector = relationship("Subsector", back_populates="stocks")

# ... keep existing imports and Sector, Subsector, Stock models ...

class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String)
    email = Column(String, unique=True, index=True)
    hashed_password = Column(String)
    created_at = Column(DateTime, default=datetime.utcnow)

from sqlalchemy import Column, Integer, String, ForeignKey, UniqueConstraint

class WatchlistItem(Base):
    __tablename__ = "watchlist_items"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    stock_symbol = Column(String, ForeignKey("stocks.symbol"), nullable=False)
    __table_args__ = (UniqueConstraint("user_id", "stock_symbol", name="uq_user_stock"),)
    
def init_db():
    Base.metadata.create_all(bind=engine)