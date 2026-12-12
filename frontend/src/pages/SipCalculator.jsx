import { useState, useMemo } from "react";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";

export default function SipCalculator({ darkMode }) {
  const [monthlySip, setMonthlySip] = useState(5000);
  const [years, setYears] = useState(10);
  const [annualReturn, setAnnualReturn] = useState(12);
  const [inflationRate, setInflationRate] = useState(6);

  const { chartData, invested, nominalValue, realValue } = useMemo(() => {
    const r = annualReturn / 12 / 100;
    const inf = inflationRate / 100;
    const data = [];
    let totalInvested = 0;
    let corpus = 0;

    for (let yr = 1; yr <= years; yr++) {
      for (let m = 1; m <= 12; m++) {
        totalInvested += monthlySip;
        corpus = (corpus + monthlySip) * (1 + r);
      }
      const inflationAdjusted = corpus / Math.pow(1 + inf, yr);
      data.push({
        year: `Year ${yr}`,
        Invested: Math.round(totalInvested),
        Nominal: Math.round(corpus),
        InflationAdjusted: Math.round(inflationAdjusted),
      });
    }
    const last = data[data.length - 1] || { Invested: 0, Nominal: 0, InflationAdjusted: 0 };
    return {
      chartData: data,
      invested: last.Invested,
      nominalValue: last.Nominal,
      realValue: last.InflationAdjusted,
    };
  }, [monthlySip, years, annualReturn, inflationRate]);

  const cardBg = darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200";

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      <h1 className="text-2xl font-bold text-emerald-600">Inflation-Adjusted SIP & ROI Wealth Simulator</h1>

      <div className="grid md:grid-cols-2 gap-6">
        <div className={`p-6 rounded-xl border space-y-5 ${cardBg}`}>
          <div>
            <label className="flex justify-between font-medium">
              <span>Monthly SIP Amount</span>
              <span className="text-emerald-600 font-bold">₹{monthlySip.toLocaleString("en-IN")}</span>
            </label>
            <input type="range" min="500" max="100000" step="500" value={monthlySip}
              onChange={(e) => setMonthlySip(Number(e.target.value))} className="w-full accent-emerald-600" />
          </div>

          <div>
            <label className="flex justify-between font-medium">
              <span>Investment Horizon</span>
              <span className="text-emerald-600 font-bold">{years} Years</span>
            </label>
            <input type="range" min="1" max="30" value={years}
              onChange={(e) => setYears(Number(e.target.value))} className="w-full accent-emerald-600" />
          </div>

          <div>
            <label className="flex justify-between font-medium">
              <span>Expected Annual Return (CAGR)</span>
              <span className="text-emerald-600 font-bold">{annualReturn}%</span>
            </label>
            <input type="range" min="6" max="24" step="0.5" value={annualReturn}
              onChange={(e) => setAnnualReturn(Number(e.target.value))} className="w-full accent-emerald-600" />
          </div>

          <div>
            <label className="flex justify-between font-medium">
              <span>Expected Inflation Rate</span>
              <span className="text-amber-500 font-bold">{inflationRate}%</span>
            </label>
            <input type="range" min="3" max="10" step="0.5" value={inflationRate}
              onChange={(e) => setInflationRate(Number(e.target.value))} className="w-full accent-amber-500" />
          </div>
        </div>

        <div className={`p-6 rounded-xl border flex flex-col justify-between ${cardBg}`}>
          <div className="grid grid-cols-3 gap-3 text-center mb-4">
            <div className="p-3 rounded-lg bg-slate-500/10">
              <p className="text-xs opacity-75">Total Invested</p>
              <p className="font-bold text-lg">₹{invested.toLocaleString("en-IN")}</p>
            </div>
            <div className="p-3 rounded-lg bg-emerald-500/10">
              <p className="text-xs opacity-75">Projected Corpus</p>
              <p className="font-bold text-lg text-emerald-600">₹{nominalValue.toLocaleString("en-IN")}</p>
            </div>
            <div className="p-3 rounded-lg bg-amber-500/10">
              <p className="text-xs opacity-75">Real Value (Today's ₹)</p>
              <p className="font-bold text-lg text-amber-600">₹{realValue.toLocaleString("en-IN")}</p>
            </div>
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="year" />
                <YAxis tickFormatter={(v) => `₹${(v / 100000).toFixed(1)}L`} />
                <Tooltip formatter={(v) => `₹${Number(v).toLocaleString("en-IN")}`} />
                <Area type="monotone" dataKey="Nominal" stroke="#10b981" fill="#10b981" fillOpacity={0.2} />
                <Area type="monotone" dataKey="InflationAdjusted" stroke="#f59e0b" fill="#f59e0b" fillOpacity={0.2} />
                <Area type="monotone" dataKey="Invested" stroke="#64748b" fill="#64748b" fillOpacity={0.15} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}