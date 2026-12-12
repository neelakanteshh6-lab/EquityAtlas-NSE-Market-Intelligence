import { useState, useEffect } from "react";
import { Link } from "react-router-dom";

const API_BASE = "https://equity-atlas-nse-market-intelligence-b29v-eafc884y6.vercel.app/docs#/";

export default function Watchlist({ darkMode }) {
  const [stocks, setStocks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const getAuthHeaders = () => {
    for (let i = 0; i < sessionStorage.length; i++) {
      const val = sessionStorage.getItem(sessionStorage.key(i));
      if (val && val.startsWith("eyJ")) {
        return { Authorization: `Bearer ${val}` };
      }
      if (val && val.includes("eyJ")) {
        try {
          const parsed = JSON.parse(val);
          const tok = parsed.token || parsed.access_token;
          if (tok) return { Authorization: `Bearer ${tok}` };
        } catch {}
      }
    }
    return {};
  };

  useEffect(() => {
    let active = true;
    fetch(`${API_BASE}/api/watchlist`, { headers: getAuthHeaders() })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (active) setStocks(Array.isArray(data) ? data : []);
      })
      .catch((err) => {
        if (active) {
          setStocks([]);
          setError(`Could not load watchlist (${err.message}). Ensure backend is running.`);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleRemove = async (symbol) => {
    try {
      await fetch(`${API_BASE}/api/watchlist/${symbol}`, {
        method: "DELETE",
        headers: getAuthHeaders(),
      });
      setStocks((prev) => prev.filter((s) => s.symbol !== symbol));
    } catch {
      setError("Failed to remove stock from watchlist.");
    }
  };

  const cardBg = darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200";

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-emerald-600">My Personal NSE Watchlist</h1>
        <span className="text-sm opacity-75">{stocks.length} Saved Stocks</span>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <p className="opacity-75">Loading your watchlist...</p>
      ) : stocks.length === 0 ? (
        <div className={`p-8 rounded-xl border text-center space-y-3 ${cardBg}`}>
          <p className="font-medium">Your watchlist is empty.</p>
          <p className="text-sm opacity-75">
            Open any sector and click the Watchlist star next to a stock to save it here.
          </p>
          <Link
            to="/"
            className="inline-block px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium"
          >
            Browse 12 NSE Sectors
          </Link>
        </div>
      ) : (
        <div className={`rounded-xl border overflow-hidden ${cardBg}`}>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-700/20 text-xs uppercase opacity-70">
                <th className="p-4">Symbol</th>
                <th className="p-4">Company</th>
                <th className="p-4">Sector</th>
                <th className="p-4">Live Price</th>
                <th className="p-4">Day Change</th>
                <th className="p-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {stocks.map((st) => {
                const changePct =
                  st.last_price && st.prev_close
                    ? (((st.last_price - st.prev_close) / st.prev_close) * 100).toFixed(2)
                    : null;
                const isUp = Number(changePct) >= 0;
                return (
                  <tr key={st.symbol} className="border-b border-slate-700/10">
                    <td className="p-4 font-bold text-emerald-600">
                      <Link to={`/stock/${st.symbol}`}>{st.nse_symbol}</Link>
                    </td>
                    <td className="p-4">{st.company_name}</td>
                    <td className="p-4 text-sm opacity-75">{st.sector}</td>
                    <td className="p-4 font-semibold">
                      ₹{st.last_price?.toLocaleString("en-IN") ?? "N/A"}
                    </td>
                    <td className={`p-4 font-medium ${isUp ? "text-emerald-600" : "text-rose-500"}`}>
                      {changePct !== null ? `${isUp ? "+" : ""}${changePct}%` : "—"}
                    </td>
                    <td className="p-4 text-right">
                      <button
                        onClick={() => handleRemove(st.symbol)}
                        className="px-3 py-1 rounded-md text-xs bg-rose-500/10 text-rose-500 hover:bg-rose-500/20"
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}