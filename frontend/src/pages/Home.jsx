import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { Layers, ArrowRight } from "lucide-react";

export default function Home({ darkMode }) {
  const [sectors, setSectors] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    const token = sessionStorage.getItem("ea_token");
    axios
      .get("https://equity-atlas-nse-market-intelligence-b29v-eafc884y6.vercel.app/docs#//api/sectors", {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then((res) => setSectors(res.data))
      .catch((err) => {
        console.error(err);
        setError("Could not load sectors. Make sure your backend server is running.");
      });
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-6 py-10">
      <div className="mb-8">
        <h1
          className={`text-3xl font-bold mb-2 ${
            darkMode ? "text-white" : "text-slate-900"
          }`}
        >
          NSE Market Sectors
        </h1>
        <p className={darkMode ? "text-slate-400" : "text-slate-600"}>
          Explore Indian equities organized across 12 core market sectors and subsectors.
        </p>
      </div>

      {error && (
        <div className="mb-6 p-4 rounded-lg bg-rose-500/10 border border-rose-500/40 text-rose-500 text-sm">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {sectors.map((sec) => (
          <Link
            key={sec.id}
            to={`/sector/${sec.slug}`}
            className={`border rounded-xl p-6 transition group ${
              darkMode
                ? "bg-slate-900 border-slate-800 hover:border-emerald-500/60"
                : "bg-white border-slate-200 hover:border-emerald-500 shadow-sm hover:shadow-md"
            }`}
          >
            <div className="flex justify-between items-start mb-4">
              <div className="p-2.5 bg-emerald-500/10 rounded-lg text-emerald-500">
                <Layers className="w-6 h-6" />
              </div>
              <ArrowRight className="w-5 h-5 text-slate-400 group-hover:text-emerald-500 transition" />
            </div>
            <h2
              className={`text-lg font-semibold mb-1 ${
                darkMode ? "text-white" : "text-slate-900"
              }`}
            >
              {sec.name}
            </h2>
            <p className={`text-sm ${darkMode ? "text-slate-400" : "text-slate-600"}`}>
              {sec.subsector_count} Subsectors • {sec.stock_count} Stocks
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
}