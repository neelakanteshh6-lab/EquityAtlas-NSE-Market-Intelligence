import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import axios from "axios";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip } from "recharts";

export default function StockDetail({ darkMode }) {
  const { symbol } = useParams();
  const [stock, setStock] = useState(null);
  const [period, setPeriod] = useState("6mo");
  const [savedMsg, setSavedMsg] = useState("");

  useEffect(() => {
    const token = sessionStorage.getItem("ea_token");
    axios
      .get(`https://equity-atlas-nse-market-intelligence-b29v-eafc884y6.vercel.app/docs#//api/stocks/${symbol}?period=${period}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then((res) => setStock(res.data));
  }, [symbol, period]);

  const handleAddToWatchlist = async () => {
    try {
      const token = sessionStorage.getItem("ea_token");
      await axios.post(
        `https://equity-atlas-nse-market-intelligence-b29v-eafc884y6.vercel.app/docs#//api/watchlist/${encodeURIComponent(stock.symbol)}`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setSavedMsg("★ Added to Watchlist!");
      setTimeout(() => setSavedMsg(""), 2500);
    } catch (err) {
      setSavedMsg("Could not save stock.");
    }
  };

  if (!stock) {
    return (
      <div className={`p-10 ${darkMode ? "text-slate-400" : "text-slate-600"}`}>
        Fetching live NSE market data...
      </div>
    );
  }

  const change = stock.live_price && stock.prev_close ? stock.live_price - stock.prev_close : 0;
  const pct = stock.prev_close ? ((change / stock.prev_close) * 100).toFixed(2) : 0;

  return (
    <div className="max-w-5xl mx-auto px-6 py-10">
      <div className={`text-sm mb-3 ${darkMode ? "text-slate-400" : "text-slate-500"}`}>
        <Link to="/" className="hover:text-emerald-500">
          Sectors
        </Link>{" "}
        /{" "}
        <Link to={`/sector/${stock.sector_slug}`} className="hover:text-emerald-500">
          {stock.sector}
        </Link>{" "}
        / <span className={darkMode ? "text-slate-200" : "text-slate-800"}>{stock.subsector}</span>
      </div>

      <div className="flex flex-wrap justify-between items-end mb-8 gap-4">
        <div>
          <span className="text-xs font-bold px-2.5 py-1 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 rounded">
            NSE: {stock.nse_symbol}
          </span>
          <h1
            className={`text-3xl font-bold mt-2 ${
              darkMode ? "text-white" : "text-slate-900"
            }`}
          >
            {stock.company_name}
          </h1>
        </div>

        <div className="flex items-center gap-5">
          <button
            onClick={handleAddToWatchlist}
            className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold transition shadow-sm cursor-pointer"
          >
            {savedMsg || "★ Add to Watchlist"}
          </button>

          <div className="text-right">
            <div
              className={`text-3xl font-bold ${
                darkMode ? "text-white" : "text-slate-900"
              }`}
            >
              ₹{stock.live_price?.toLocaleString("en-IN")}
            </div>
            <div
              className={`text-sm font-semibold ${
                change >= 0 ? "text-emerald-500" : "text-rose-500"
              }`}
            >
              {change >= 0 ? "+" : ""}
              {change.toFixed(2)} ({pct}%)
            </div>
          </div>
        </div>
      </div>

      {/* Chart Card */}
      <div
        className={`border rounded-xl p-6 mb-8 ${
          darkMode
            ? "bg-slate-900 border-slate-800"
            : "bg-white border-slate-200 shadow-sm"
        }`}
      >
        <div className="flex justify-between items-center mb-4">
          <span
            className={`text-sm font-medium ${
              darkMode ? "text-slate-300" : "text-slate-700"
            }`}
          >
            Price History
          </span>
          <div className="flex gap-2">
            {["1mo", "6mo", "1y", "5y"].map((p) => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={`px-3 py-1 rounded text-xs font-semibold uppercase cursor-pointer transition ${
                  period === p
                    ? "bg-emerald-500 text-white"
                    : darkMode
                    ? "bg-slate-800 text-slate-400 hover:bg-slate-700"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={stock.chart}>
              <XAxis
                dataKey="date"
                stroke={darkMode ? "#64748b" : "#94a3b8"}
                fontSize={12}
                tickMargin={8}
              />
              <YAxis
                domain={["auto", "auto"]}
                stroke={darkMode ? "#64748b" : "#94a3b8"}
                fontSize={12}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: darkMode ? "#0f172a" : "#ffffff",
                  borderColor: darkMode ? "#1e293b" : "#e2e8f0",
                  color: darkMode ? "#ffffff" : "#0f172a",
                  borderRadius: "8px",
                }}
              />
              <Area
                type="monotone"
                dataKey="close"
                stroke="#10b981"
                fill="#10b981"
                fillOpacity={0.15}
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Key Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div
          className={`border p-4 rounded-xl ${
            darkMode
              ? "bg-slate-900 border-slate-800"
              : "bg-white border-slate-200 shadow-sm"
          }`}
        >
          <div className={`text-xs ${darkMode ? "text-slate-400" : "text-slate-500"}`}>
            Market Cap
          </div>
          <div
            className={`text-lg font-semibold mt-1 ${
              darkMode ? "text-white" : "text-slate-900"
            }`}
          >
            {stock.market_cap ? `₹${(stock.market_cap / 1e7).toFixed(0)} Cr` : "—"}
          </div>
        </div>

        <div
          className={`border p-4 rounded-xl ${
            darkMode
              ? "bg-slate-900 border-slate-800"
              : "bg-white border-slate-200 shadow-sm"
          }`}
        >
          <div className={`text-xs ${darkMode ? "text-slate-400" : "text-slate-500"}`}>
            Trailing P/E
          </div>
          <div
            className={`text-lg font-semibold mt-1 ${
              darkMode ? "text-white" : "text-slate-900"
            }`}
          >
            {stock.pe_ratio?.toFixed(2) || "—"}
          </div>
        </div>

        <div
          className={`border p-4 rounded-xl ${
            darkMode
              ? "bg-slate-900 border-slate-800"
              : "bg-white border-slate-200 shadow-sm"
          }`}
        >
          <div className={`text-xs ${darkMode ? "text-slate-400" : "text-slate-500"}`}>
            Day High
          </div>
          <div
            className={`text-lg font-semibold mt-1 ${
              darkMode ? "text-white" : "text-slate-900"
            }`}
          >
            ₹{stock.day_high || "—"}
          </div>
        </div>

        <div
          className={`border p-4 rounded-xl ${
            darkMode
              ? "bg-slate-900 border-slate-800"
              : "bg-white border-slate-200 shadow-sm"
          }`}
        >
          <div className={`text-xs ${darkMode ? "text-slate-400" : "text-slate-500"}`}>
            Day Low
          </div>
          <div
            className={`text-lg font-semibold mt-1 ${
              darkMode ? "text-white" : "text-slate-900"
            }`}
          >
            ₹{stock.day_low || "—"}
          </div>
        </div>
      </div>
    </div>
  );
}