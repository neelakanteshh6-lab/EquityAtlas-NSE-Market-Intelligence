import { useState, useEffect } from "react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";

const API_BASE = "https://equity-atlas-nse-market-intelligence-b29v-eafc884y6.vercel.app/docs#/";

export default function SectorCompare({ darkMode }) {
  const [sectors, setSectors] = useState([]);
  const [selectedSlugs, setSelectedSlugs] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let token = "";
    for (let i = 0; i < sessionStorage.length; i++) {
      const val = sessionStorage.getItem(sessionStorage.key(i));
      if (val && val.startsWith("eyJ")) {
        token = val;
        break;
      }
      if (val && val.includes("eyJ")) {
        try {
          const parsed = JSON.parse(val);
          if (parsed.token || parsed.access_token) {
            token = parsed.token || parsed.access_token;
            break;
          }
        } catch {}
      }
    }

    fetch(`${API_BASE}/api/sectors-comparison`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        const list = Array.isArray(data) ? data : [];
        setSectors(list);
        setSelectedSlugs(list.slice(0, 4).map((s) => s.slug));
      })
      .catch((err) => {
        setError(`Unable to load sector comparison (${err.message}).`);
      });
  }, []);

  const toggleSector = (slug) => {
    setSelectedSlugs((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]
    );
  };

  const chartData = sectors.filter((s) => selectedSlugs.includes(s.slug));
  const cardBg = darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200";

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      <h1 className="text-2xl font-bold text-emerald-600">
        Side-by-Side Sector & Valuation Comparison
      </h1>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-sm">
          {error}
        </div>
      )}

      <div className={`p-4 rounded-xl border flex flex-wrap gap-2 ${cardBg}`}>
        {sectors.map((sec) => {
          const active = selectedSlugs.includes(sec.slug);
          return (
            <button
              key={sec.slug}
              onClick={() => toggleSector(sec.slug)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${
                active
                  ? "bg-emerald-600 text-white"
                  : darkMode
                  ? "bg-slate-800 text-slate-300"
                  : "bg-slate-100 text-slate-700"
              }`}
            >
              {sec.sector}
            </button>
          );
        })}
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <div className={`p-6 rounded-xl border ${cardBg}`}>
          <h2 className="font-semibold mb-4">Average P/E Ratio Comparison</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="sector" tick={{ fontSize: 11 }} />
                <YAxis />
                <Tooltip />
                <Bar dataKey="avg_pe" name="Avg P/E" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className={`p-6 rounded-xl border ${cardBg}`}>
          <h2 className="font-semibold mb-4">Average Daily Movement (%)</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="sector" tick={{ fontSize: 11 }} />
                <YAxis />
                <Tooltip />
                <Bar dataKey="avg_change_pct" name="Avg Change %" fill="#0ea5e9" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}