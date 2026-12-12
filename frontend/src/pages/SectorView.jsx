import { useEffect, useState, useMemo } from "react";
import { useParams, Link } from "react-router-dom";
import axios from "axios";
import {
  FolderOpen,
  ChevronRight,
  ArrowLeft,
  RefreshCw,
  TrendingUp,
  TrendingDown,
  SlidersHorizontal,
  Search,
} from "lucide-react";

export default function SectorView({ darkMode }) {
  const { slug } = useParams();
  const [sector, setSector] = useState(null);
  const [selectedSubsectorSlug, setSelectedSubsectorSlug] = useState(null);
  const [savedSymbols, setSavedSymbols] = useState({});

  const handleSaveWatchlist = async (e, symbol) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      const token = sessionStorage.getItem("ea_token");
      await axios.post(
        `https://equity-atlas-nse-market-intelligence-b29v-eafc884y6.vercel.app/docs#//api/watchlist/${encodeURIComponent(symbol)}`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setSavedSymbols((prev) => ({ ...prev, [symbol]: true }));
    } catch (err) {
      console.error("Failed to save to watchlist:", err);
    }
  };

  // Filter & Sort User Options
  const [movementFilter, setMovementFilter] = useState("ALL"); // ALL | POSITIVE | NEGATIVE
  const [sortBy, setSortBy] = useState("DEFAULT"); // DEFAULT | PRICE_DESC | PRICE_ASC | CHANGE_DESC | CHANGE_ASC | MCAP_DESC | PE_ASC
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [localQuery, setLocalQuery] = useState("");

  // Live Market Refresh State
  const [refreshing, setRefreshing] = useState(false);
  const [autoLive, setAutoLive] = useState(false);
  const [lastSynced, setLastSynced] = useState(null);

  const fetchSectorData = async () => {
    const token = sessionStorage.getItem("ea_token");
    const res = await axios.get(`https://equity-atlas-nse-market-intelligence-b29v-eafc884y6.vercel.app/docs#//api/sectors/${slug}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    setSector(res.data);
  };

  useEffect(() => {
    fetchSectorData().then(() => {
      setSelectedSubsectorSlug(null);
      resetFilters();
    });
  }, [slug]);

  const resetFilters = () => {
    setMovementFilter("ALL");
    setSortBy("DEFAULT");
    setMinPrice("");
    setMaxPrice("");
    setLocalQuery("");
  };

  // Trigger live price refresh from yfinance
  const handleLiveRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      const token = sessionStorage.getItem("ea_token");
      await axios.post(
        `https://equity-atlas-nse-market-intelligence-b29v-eafc884y6.vercel.app/docs#//api/sectors/${slug}/refresh-live`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      await fetchSectorData();
      setLastSynced(new Date().toLocaleTimeString());
    } catch (err) {
      console.error("Live refresh failed:", err);
    } finally {
      setRefreshing(false);
    }
  };

  // Optional 30-second Auto-Refresh interval when user enables "Live Auto-Sync"
  useEffect(() => {
    if (!autoLive || !selectedSubsectorSlug) return;
    const interval = setInterval(() => {
      handleLiveRefresh();
    }, 30000);
    return () => clearInterval(interval);
  }, [autoLive, selectedSubsectorSlug, slug]);

  const activeSubsector = useMemo(() => {
    if (!sector || !selectedSubsectorSlug) return null;
    return sector.subsectors.find((s) => s.slug === selectedSubsectorSlug) || null;
  }, [sector, selectedSubsectorSlug]);

  // Compute movement metrics, apply user filters, and apply sorting
  const processedStocks = useMemo(() => {
    if (!activeSubsector) return [];

    const enriched = activeSubsector.stocks.map((st) => {
      const hasPrices = st.last_price != null && st.prev_close != null && st.prev_close !== 0;
      const changeAmt = hasPrices ? st.last_price - st.prev_close : null;
      const changePct = hasPrices ? ((st.last_price - st.prev_close) / st.prev_close) * 100 : null;
      return {
        ...st,
        changeAmt,
        changePct,
      };
    });

    // 1. Apply Movement Filter (Positive / Negative / All)
    let filtered = enriched.filter((st) => {
      if (movementFilter === "POSITIVE") return st.changePct !== null && st.changePct > 0;
      if (movementFilter === "NEGATIVE") return st.changePct !== null && st.changePct < 0;
      return true;
    });

    // 2. Apply Price Range Filter (Min / Max ₹)
    if (minPrice !== "") {
      const min = parseFloat(minPrice);
      if (!isNaN(min)) filtered = filtered.filter((st) => st.last_price != null && st.last_price >= min);
    }
    if (maxPrice !== "") {
      const max = parseFloat(maxPrice);
      if (!isNaN(max)) filtered = filtered.filter((st) => st.last_price != null && st.last_price <= max);
    }

    // 3. Apply Local Search Filter
    if (localQuery.trim() !== "") {
      const q = localQuery.toLowerCase();
      filtered = filtered.filter(
        (st) =>
          st.nse_symbol.toLowerCase().includes(q) ||
          st.company_name.toLowerCase().includes(q)
      );
    }

    // 4. Apply Sorting
    const sorted = [...filtered];
    switch (sortBy) {
      case "PRICE_DESC":
        sorted.sort((a, b) => (b.last_price ?? -1) - (a.last_price ?? -1));
        break;
      case "PRICE_ASC":
        sorted.sort((a, b) => (a.last_price ?? Infinity) - (b.last_price ?? Infinity));
        break;
      case "CHANGE_DESC":
        sorted.sort((a, b) => (b.changePct ?? -9999) - (a.changePct ?? -9999));
        break;
      case "CHANGE_ASC":
        sorted.sort((a, b) => (a.changePct ?? 9999) - (b.changePct ?? 9999));
        break;
      case "MCAP_DESC":
        sorted.sort((a, b) => (b.market_cap ?? -1) - (a.market_cap ?? -1));
        break;
      case "PE_ASC":
        sorted.sort((a, b) => (a.pe_ratio ?? Infinity) - (b.pe_ratio ?? Infinity));
        break;
      default:
        break;
    }

    return sorted;
  }, [activeSubsector, movementFilter, sortBy, minPrice, maxPrice, localQuery]);

  if (!sector) {
    return (
      <div className={`p-10 ${darkMode ? "text-slate-400" : "text-slate-600"}`}>
        Loading sector data...
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-6 py-10">
      {/* Breadcrumb */}
      <div
        className={`text-sm mb-2 flex items-center gap-1.5 ${
          darkMode ? "text-slate-400" : "text-slate-500"
        }`}
      >
        <Link to="/" className="hover:text-emerald-500">
          Sectors
        </Link>
        <span>/</span>
        {activeSubsector ? (
          <>
            <button
              onClick={() => {
                setSelectedSubsectorSlug(null);
                setAutoLive(false);
              }}
              className="hover:text-emerald-500 cursor-pointer"
            >
              {sector.name}
            </button>
            <span>/</span>
            <span className={darkMode ? "text-slate-200" : "text-slate-800 font-medium"}>
              {activeSubsector.name}
            </span>
          </>
        ) : (
          <span className={darkMode ? "text-slate-200" : "text-slate-800 font-medium"}>
            {sector.name}
          </span>
        )}
      </div>

      {/* Page Title & Actions */}
      <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
        <h1 className={`text-3xl font-bold ${darkMode ? "text-white" : "text-slate-900"}`}>
          {activeSubsector ? activeSubsector.name : sector.name}
        </h1>

        {activeSubsector && (
          <div className="flex flex-wrap items-center gap-3">
            {/* Manual Live Refresh Button */}
            <button
              onClick={handleLiveRefresh}
              disabled={refreshing}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-600 dark:text-emerald-400 text-sm font-semibold transition cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
              <span>{refreshing ? "Syncing Live NSE..." : "Refresh Live Prices"}</span>
            </button>

            {/* Auto-Live 30s Toggle */}
            <button
              onClick={() => setAutoLive(!autoLive)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-semibold transition cursor-pointer ${
                autoLive
                  ? "bg-emerald-500 text-slate-950 border-emerald-400"
                  : darkMode
                  ? "bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-600"
                  : "bg-white text-slate-700 border-slate-300 hover:border-slate-400"
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  autoLive ? "bg-slate-950 animate-ping" : "bg-slate-400"
                }`}
              />
              <span>{autoLive ? "Live Auto-Sync: ON" : "Auto-Sync: OFF"}</span>
            </button>

            {/* Back to Subsectors Button */}
            <button
              onClick={() => {
                setSelectedSubsectorSlug(null);
                setAutoLive(false);
              }}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition cursor-pointer ${
                darkMode
                  ? "bg-slate-800 hover:bg-slate-700 text-slate-200"
                  : "bg-slate-200 hover:bg-slate-300 text-slate-800"
              }`}
            >
              <ArrowLeft className="w-4 h-4" />
              <span>All Subsectors</span>
            </button>
          </div>
        )}
      </div>

      {/* VIEW 1: Subsectors Vertical List */}
      {!activeSubsector ? (
        <div>
          <h2
            className={`text-sm font-semibold uppercase tracking-wider mb-4 ${
              darkMode ? "text-slate-400" : "text-slate-500"
            }`}
          >
            Select a Subsector ({sector.subsectors.length})
          </h2>

          <div className="flex flex-col gap-3">
            {sector.subsectors.map((sub) => (
              <button
                key={sub.id}
                onClick={() => {
                  setSelectedSubsectorSlug(sub.slug);
                  resetFilters();
                }}
                className={`w-full flex items-center justify-between px-5 py-4 rounded-xl border text-left transition cursor-pointer group ${
                  darkMode
                    ? "bg-slate-900 border-slate-800 text-slate-200 hover:border-emerald-500/60 hover:bg-slate-800/70"
                    : "bg-white border-slate-200 text-slate-800 hover:border-emerald-500 shadow-sm hover:shadow-md"
                }`}
              >
                <div className="flex items-center gap-3">
                  <FolderOpen className="w-5 h-5 text-emerald-500" />
                  <span
                    className={`text-base sm:text-lg font-medium ${
                      darkMode ? "group-hover:text-white" : "group-hover:text-slate-950"
                    }`}
                  >
                    {sub.name}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`px-3 py-1 rounded-lg text-sm font-semibold transition ${
                      darkMode
                        ? "bg-slate-800 text-slate-300 group-hover:bg-emerald-500 group-hover:text-slate-950"
                        : "bg-slate-100 text-slate-700 group-hover:bg-emerald-500 group-hover:text-white"
                    }`}
                  >
                    {sub.stocks.length} {sub.stocks.length === 1 ? "Stock" : "Stocks"}
                  </span>
                  <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-emerald-500 transition" />
                </div>
              </button>
            ))}
          </div>
        </div>
      ) : (
        /* VIEW 2: User Controls + Filtered & Sorted Stocks Table */
        <div>
          {/* Interactive Filter & Sort Control Panel */}
          <div
            className={`border rounded-xl p-4 mb-6 space-y-4 ${
              darkMode
                ? "bg-slate-900 border-slate-800"
                : "bg-white border-slate-200 shadow-sm"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              {/* 1. Movement Filter Buttons (All / Positive / Negative) */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setMovementFilter("ALL")}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    movementFilter === "ALL"
                      ? "bg-emerald-500 text-white"
                      : darkMode
                      ? "bg-slate-800 text-slate-300 hover:bg-slate-700"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  All Stocks ({activeSubsector.stocks.length})
                </button>

                <button
                  onClick={() => {
                    setMovementFilter("POSITIVE");
                    setSortBy("CHANGE_DESC");
                  }}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    movementFilter === "POSITIVE"
                      ? "bg-emerald-600 text-white"
                      : "bg-emerald-500/10 text-emerald-600 border border-emerald-500/30 hover:bg-emerald-500/20"
                  }`}
                >
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>Positive Movement</span>
                </button>

                <button
                  onClick={() => {
                    setMovementFilter("NEGATIVE");
                    setSortBy("CHANGE_ASC");
                  }}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    movementFilter === "NEGATIVE"
                      ? "bg-rose-600 text-white"
                      : "bg-rose-500/10 text-rose-600 border border-rose-500/30 hover:bg-rose-500/20"
                  }`}
                >
                  <TrendingDown className="w-3.5 h-3.5" />
                  <span>Negative Movement</span>
                </button>
              </div>

              {/* 2. Sort By Dropdown */}
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-slate-400" />
                <label
                  className={`text-xs font-medium ${
                    darkMode ? "text-slate-400" : "text-slate-600"
                  }`}
                >
                  Sort By:
                </label>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className={`border text-xs rounded-lg px-3 py-2 focus:outline-none focus:border-emerald-500 ${
                    darkMode
                      ? "bg-slate-950 border-slate-700 text-slate-200"
                      : "bg-slate-50 border-slate-300 text-slate-800"
                  }`}
                >
                  <option value="DEFAULT">Default (A–Z)</option>
                  <option value="PRICE_DESC">Price: High to Low (₹)</option>
                  <option value="PRICE_ASC">Price: Low to High (₹)</option>
                  <option value="CHANGE_DESC">Day Movement: Top Gainers (%)</option>
                  <option value="CHANGE_ASC">Day Movement: Top Losers (%)</option>
                  <option value="MCAP_DESC">Market Cap: High to Low</option>
                  <option value="PE_ASC">P/E Ratio: Low to High</option>
                </select>
              </div>
            </div>

            {/* Bottom Row: Price Range Filter + Local Search + Status */}
            <div
              className={`flex flex-wrap items-center justify-between gap-4 pt-3 border-t ${
                darkMode ? "border-slate-800/80" : "border-slate-200"
              }`}
            >
              <div className="flex flex-wrap items-center gap-3">
                {/* Price Min/Max Filter */}
                <div
                  className={`flex items-center gap-2 text-xs ${
                    darkMode ? "text-slate-400" : "text-slate-600"
                  }`}
                >
                  <span>Price Range (₹):</span>
                  <input
                    type="number"
                    placeholder="Min"
                    value={minPrice}
                    onChange={(e) => setMinPrice(e.target.value)}
                    className={`w-24 border rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-emerald-500 ${
                      darkMode
                        ? "bg-slate-950 border-slate-700 text-white"
                        : "bg-slate-50 border-slate-300 text-slate-900"
                    }`}
                  />
                  <span>to</span>
                  <input
                    type="number"
                    placeholder="Max"
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(e.target.value)}
                    className={`w-24 border rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-emerald-500 ${
                      darkMode
                        ? "bg-slate-950 border-slate-700 text-white"
                        : "bg-slate-50 border-slate-300 text-slate-900"
                    }`}
                  />
                </div>

                {/* Search within subsector */}
                <div
                  className={`flex items-center border rounded-lg px-2.5 py-1.5 ${
                    darkMode
                      ? "bg-slate-950 border-slate-700"
                      : "bg-slate-50 border-slate-300"
                  }`}
                >
                  <Search className="w-3.5 h-3.5 text-slate-400 mr-1.5" />
                  <input
                    type="text"
                    placeholder="Filter symbol/name..."
                    value={localQuery}
                    onChange={(e) => setLocalQuery(e.target.value)}
                    className={`bg-transparent text-xs focus:outline-none w-40 ${
                      darkMode ? "text-white" : "text-slate-900"
                    }`}
                  />
                </div>

                {(movementFilter !== "ALL" ||
                  sortBy !== "DEFAULT" ||
                  minPrice ||
                  maxPrice ||
                  localQuery) && (
                  <button
                    onClick={resetFilters}
                    className="text-xs text-emerald-500 hover:underline font-medium cursor-pointer"
                  >
                    Reset Filters
                  </button>
                )}
              </div>

              <div className={`text-xs ${darkMode ? "text-slate-400" : "text-slate-600"}`}>
                Showing{" "}
                <strong className={darkMode ? "text-white" : "text-slate-900"}>
                  {processedStocks.length}
                </strong>{" "}
                stocks
                {lastSynced && (
                  <span className="ml-2 text-emerald-500 font-medium">
                    • Synced at {lastSynced}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Filtered & Sorted Stocks Table */}
          <div
            className={`border rounded-xl overflow-x-auto ${
              darkMode
                ? "bg-slate-900 border-slate-800"
                : "bg-white border-slate-200 shadow-sm"
            }`}
          >
            <table className="w-full text-left border-collapse">
              <thead>
                <tr
                  className={`border-b text-xs uppercase ${
                    darkMode
                      ? "border-slate-800 text-slate-400 bg-slate-950/50"
                      : "border-slate-200 text-slate-500 bg-slate-100/80"
                  }`}
                >
                  <th className="py-3.5 px-5">NSE Symbol</th>
                  <th className="py-3.5 px-5">Company Name</th>
                  <th className="py-3.5 px-5 text-right">Live Price (₹)</th>
                  <th className="py-3.5 px-5 text-right">Day Movement</th>
                  <th className="py-3.5 px-5 text-right">Market Cap</th>
                  <th className="py-3.5 px-5 text-right">P/E Ratio</th>
                  <th className="py-3.5 px-5 text-center">Watchlist</th>
                </tr>
              </thead>
              <tbody
                className={`divide-y text-sm ${
                  darkMode ? "divide-slate-800" : "divide-slate-200"
                }`}
              >
                {processedStocks.length === 0 ? (
                  <tr>
                    <td
                      colSpan="7"
                      className={`py-8 text-center ${
                        darkMode ? "text-slate-400" : "text-slate-500"
                      }`}
                    >
                      No stocks match your selected filter criteria.
                    </td>
                  </tr>
                ) : (
                  processedStocks.map((st) => {
                    const isPositive = st.changePct != null && st.changePct > 0;
                    const isNegative = st.changePct != null && st.changePct < 0;

                    return (
                      <tr
                        key={st.symbol}
                        className={`transition ${
                          darkMode ? "hover:bg-slate-800/50" : "hover:bg-slate-50"
                        }`}
                      >
                        <td className="py-3.5 px-5 font-semibold text-emerald-600 dark:text-emerald-400">
                          <Link to={`/stock/${st.symbol}`}>{st.nse_symbol}</Link>
                        </td>
                        <td className={darkMode ? "py-3.5 px-5 text-white" : "py-3.5 px-5 text-slate-900 font-medium"}>
                          <Link to={`/stock/${st.symbol}`} className="hover:underline">
                            {st.company_name}
                          </Link>
                        </td>
                        <td
                          className={`py-3.5 px-5 text-right font-semibold ${
                            darkMode ? "text-white" : "text-slate-900"
                          }`}
                        >
                          {st.last_price != null
                            ? `₹${st.last_price.toLocaleString("en-IN")}`
                            : "—"}
                        </td>
                        <td className="py-3.5 px-5 text-right font-medium">
                          {st.changePct != null ? (
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-semibold ${
                                isPositive
                                  ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                  : isNegative
                                  ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                                  : darkMode
                                  ? "bg-slate-800 text-slate-300"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {isPositive ? "+" : ""}
                              {st.changeAmt.toFixed(2)} ({isPositive ? "+" : ""}
                              {st.changePct.toFixed(2)}%)
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td
                          className={`py-3.5 px-5 text-right ${
                            darkMode ? "text-slate-300" : "text-slate-600"
                          }`}
                        >
                          {st.market_cap ? `₹${(st.market_cap / 1e7).toFixed(0)} Cr` : "—"}
                        </td>
                        <td
                          className={`py-3.5 px-5 text-right ${
                            darkMode ? "text-slate-300" : "text-slate-600"
                          }`}
                        >
                          {st.pe_ratio ? st.pe_ratio.toFixed(2) : "—"}
                        </td>
                        <td className="py-3.5 px-5 text-center">
                          <button
                            onClick={(e) => handleSaveWatchlist(e, st.symbol)}
                            className={`px-3 py-1 rounded-md text-xs font-semibold transition cursor-pointer ${
                              savedSymbols[st.symbol]
                                ? "bg-emerald-600 text-white"
                                : "bg-amber-500/15 text-amber-600 hover:bg-amber-500 hover:text-white"
                            }`}
                          >
                            {savedSymbols[st.symbol] ? "✓ Saved" : "★ Watchlist"}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}