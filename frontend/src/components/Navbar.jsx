import { useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { TrendingUp, Search, LogOut, Sun, Moon } from "lucide-react";

const API_BASE = "https://equity-atlas-nse-market-intelligence-b29v-eafc884y6.vercel.app/docs#/";

function getStoredToken() {
  for (let i = 0; i < sessionStorage.length; i++) {
    const val = sessionStorage.getItem(sessionStorage.key(i));
    if (val && val.startsWith("eyJ")) return val;
    if (val && val.includes("eyJ")) {
      try {
        const parsed = JSON.parse(val);
        if (parsed.token || parsed.access_token) {
          return parsed.token || parsed.access_token;
        }
      } catch {}
    }
  }
  return "";
}

export default function Navbar({ user, onLogout, darkMode, setDarkMode }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const token = getStoredToken();
        const headers = token ? { Authorization: `Bearer ${token}` } : {};
        const encoded = encodeURIComponent(query.trim());

        let res = await fetch(`${API_BASE}/api/search?q=${encoded}`, {
          headers,
          signal: controller.signal,
        });

        // Fallback if backend route is named /api/stocks/search
        if (res.status === 404) {
          res = await fetch(`${API_BASE}/api/stocks/search?q=${encoded}`, {
            headers,
            signal: controller.signal,
          });
        }

        if (!res.ok) {
          setResults([]);
          return;
        }

        const data = await res.json();
        const list = Array.isArray(data)
          ? data
          : Array.isArray(data?.results)
          ? data.results
          : [];
        setResults(list);
      } catch (err) {
        if (err.name !== "AbortError") {
          setResults([]);
        }
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const navLinkClass = (path) => {
    const isActive = location.pathname === path;
    if (isActive) {
      return "text-sm font-semibold text-emerald-500";
    }
    return `text-sm font-medium transition-colors ${
      darkMode ? "text-slate-300 hover:text-white" : "text-slate-600 hover:text-slate-900"
    }`;
  };

  const safeResults = Array.isArray(results) ? results : [];

  return (
    <nav
      className={`border-b px-6 py-4 sticky top-0 z-50 transition-colors ${
        darkMode
          ? "bg-slate-900 border-slate-800 text-slate-100"
          : "bg-white border-slate-200 text-slate-900 shadow-sm"
      }`}
    >
      <div className="max-w-7xl mx-auto flex flex-wrap justify-between items-center gap-4">
        <Link
          to="/"
          className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-bold text-xl"
        >
          <TrendingUp className="w-6 h-6 text-emerald-500" />
          <span className={darkMode ? "text-emerald-400" : "text-emerald-600"}>
            EquityAtlas{" "}
            <span className={`text-xs font-normal ${darkMode ? "text-slate-400" : "text-slate-500"}`}>
              NSE India
            </span>
          </span>
        </Link>

        {/* Search Bar */}
        <div className="relative w-full sm:w-72">
          <div
            className={`flex items-center border rounded-lg px-3 py-1.5 ${
              darkMode
                ? "bg-slate-950 border-slate-700"
                : "bg-slate-100 border-slate-300"
            }`}
          >
            <Search className="w-4 h-4 text-slate-400 mr-2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search NSE symbol or company..."
              className={`bg-transparent text-sm focus:outline-none w-full ${
                darkMode ? "text-white" : "text-slate-900"
              }`}
            />
          </div>

          {safeResults.length > 0 && (
            <div
              className={`absolute left-0 right-0 mt-1 border rounded-lg shadow-xl overflow-hidden z-50 ${
                darkMode
                  ? "bg-slate-900 border-slate-700"
                  : "bg-white border-slate-200"
              }`}
            >
              {safeResults.map((item) => (
                <button
                  key={item.symbol}
                  onClick={() => {
                    setQuery("");
                    setResults([]);
                    navigate(`/stock/${item.symbol}`);
                  }}
                  className={`w-full text-left px-4 py-2.5 flex justify-between items-center border-b last:border-none ${
                    darkMode
                      ? "hover:bg-slate-800 border-slate-800"
                      : "hover:bg-slate-100 border-slate-100"
                  }`}
                >
                  <div>
                    <div className="text-sm font-semibold text-emerald-500">
                      {item.nse_symbol || item.symbol}
                    </div>
                    <div
                      className={`text-xs truncate max-w-[180px] ${
                        darkMode ? "text-slate-300" : "text-slate-600"
                      }`}
                    >
                      {item.company_name}
                    </div>
                  </div>
                  <div className="text-xs text-slate-400">
                    {item.last_price ? `₹${item.last_price}` : ""}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Navigation Links & Controls */}
        <div className="flex flex-wrap items-center gap-4">
          <Link to="/" className={navLinkClass("/")}>
            12 Sectors
          </Link>
          <Link to="/watchlist" className={navLinkClass("/watchlist")}>
            Watchlist
          </Link>
          <Link to="/sip-calculator" className={navLinkClass("/sip-calculator")}>
            SIP Calculator
          </Link>
          <Link to="/compare" className={navLinkClass("/compare")}>
            Sector Compare
          </Link>

          {/* Theme Switcher Button (White Default <-> Black Dark Mode) */}
          <button
            onClick={() => setDarkMode(!darkMode)}
            title={darkMode ? "Switch to White Theme" : "Switch to Dark Theme"}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition cursor-pointer ${
              darkMode
                ? "bg-slate-800 border-slate-700 text-amber-400 hover:bg-slate-700"
                : "bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200"
            }`}
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            <span>{darkMode ? "White Mode" : "Dark Mode"}</span>
          </button>

          {user && (
            <div
              className={`flex items-center gap-3 pl-3 border-l ${
                darkMode ? "border-slate-700" : "border-slate-300"
              }`}
            >
              <span
                className={`text-xs hidden sm:inline ${
                  darkMode ? "text-slate-300" : "text-slate-600"
                }`}
              >
                Hi, <strong className={darkMode ? "text-white" : "text-slate-900"}>{user.full_name}</strong>
              </span>
              <button
                onClick={onLogout}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 text-xs font-semibold transition cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Logout</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}