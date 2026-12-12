import { useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import {
  TrendingUp,
  Lock,
  Mail,
  User,
  ShieldCheck,
  Sun,
  Moon,
  Flame,
  BarChart3,
  ArrowRight,
} from "lucide-react";

export default function AuthPage({ onLoginSuccess, darkMode, setDarkMode }) {
  const navigate = useNavigate();

  // Controls whether user sees the Welcome Pop-Up alone first (true) or the Login Form alone (false)
  const [showWelcome, setShowWelcome] = useState(true);

  const returningUser = localStorage.getItem("ea_registered") === "true";
  const [isLogin, setIsLogin] = useState(true);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState(
    returningUser ? "Welcome back! Sign in to access your EquityAtlas dashboard." : ""
  );
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setLoading(true);

    try {
      if (isLogin) {
        const res = await axios.post("https://equity-atlas-nse-market-intelligence-b29v-eafc884y6.vercel.app/docs#//api/auth/login", {
          email: email.trim(),
          password,
        });

        const token = res.data.access_token || res.data.token;
        const userData = res.data.user || { full_name: email.split("@")[0], email };

        if (!token) {
          setError("Login succeeded, but no access token was returned by the server.");
          return;
        }

        sessionStorage.setItem("ea_token", token);
        sessionStorage.setItem("ea_user", JSON.stringify(userData));
        localStorage.setItem("ea_registered", "true");

        onLoginSuccess(userData, token);
        navigate("/");
      } else {
        await axios.post("https://equity-atlas-nse-market-intelligence-b29v-eafc884y6.vercel.app/docs#//api/auth/register", {
          full_name: fullName.trim(),
          email: email.trim(),
          password,
        });

        localStorage.setItem("ea_registered", "true");
        setIsLogin(true);
        setPassword("");
        setInfo("Account created! Please log in with your credentials.");
      }
    } catch (err) {
      const msg =
        err.response?.data?.detail || "Authentication failed. Please check your credentials.";
      setError(msg);
      if (msg.toLowerCase().includes("already exists")) {
        localStorage.setItem("ea_registered", "true");
        setIsLogin(true);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className={`min-h-screen flex flex-col justify-between px-4 py-6 transition-colors ${
        darkMode ? "bg-slate-950 text-slate-100" : "bg-slate-50 text-slate-900"
      }`}
    >
      {/* Top Bar with Brand & Theme Toggle */}
      <div className="max-w-6xl w-full mx-auto flex justify-between items-center">
        <div className="flex items-center gap-2 font-bold text-xl">
          <TrendingUp className="w-6 h-6 text-emerald-500" />
          <span className={darkMode ? "text-emerald-400" : "text-emerald-600"}>
            EquityAtlas
          </span>
        </div>

        <button
          type="button"
          onClick={() => setDarkMode(!darkMode)}
          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-semibold transition cursor-pointer ${
            darkMode
              ? "bg-slate-900 border-slate-700 text-amber-400 hover:bg-slate-800"
              : "bg-white border-slate-300 text-slate-700 hover:bg-slate-100 shadow-sm"
          }`}
        >
          {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          <span>{darkMode ? "White Mode" : "Dark Mode"}</span>
        </button>
      </div>

      {/* STEP 1: Full-Screen Welcome Screen Alone ("BEAT INFLATION" pops first, then taglines, then "Get Started") */}
      {showWelcome ? (
        <div className="max-w-4xl w-full mx-auto my-auto py-10 text-center">
          <div className="rounded-3xl bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-700 p-10 sm:p-14 text-white shadow-2xl border border-emerald-400/30">
            {/* 1. "BEAT INFLATION" pops up first */}
            <h1 className="animate-pop-in text-5xl sm:text-6xl md:text-7xl font-extrabold tracking-tight text-white drop-shadow-md mb-6">
              BEAT <span className="text-amber-300">INFLATION</span>
            </h1>

            {/* 2. Primary Tagline appears right after the pop-up */}
            <p className="animate-tagline-1 text-lg sm:text-2xl font-medium text-emerald-50 max-w-2xl mx-auto leading-relaxed mb-6">
              Don&apos;t let rising prices shrink your hard-earned savings. Track live NSE equities across 12 core sectors and grow your wealth smarter.
            </p>

            {/* 3. Feature Highlights appear next */}
            <div className="animate-tagline-2 flex flex-wrap justify-center gap-4 text-sm sm:text-base font-medium mb-9">
              <div className="flex items-center gap-2 bg-black/20 px-4 py-2.5 rounded-xl">
                <Flame className="w-5 h-5 text-amber-300 shrink-0" />
                <span>Real-Time NSE Market Intelligence</span>
              </div>
              <div className="flex items-center gap-2 bg-black/20 px-4 py-2.5 rounded-xl">
                <BarChart3 className="w-5 h-5 text-amber-300 shrink-0" />
                <span>Instant Gainers, Losers &amp; Sector Screening</span>
              </div>
            </div>

            {/* 4. "Get Started" Button takes user to the Login Page */}
            <div className="animate-get-started">
              <button
                type="button"
                onClick={() => setShowWelcome(false)}
                className="inline-flex items-center gap-2.5 px-8 py-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-base sm:text-lg shadow-xl transition transform hover:scale-105 cursor-pointer"
              >
                <span>Get Started</span>
                <ArrowRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* STEP 2: Standalone Login / Registration Card (Shown after clicking "Get Started") */
        <div className="max-w-md w-full mx-auto my-auto py-8">
          <div
            className={`w-full rounded-2xl p-8 border transition-colors ${
              darkMode
                ? "bg-slate-900 border-slate-800 shadow-2xl"
                : "bg-white border-slate-200 shadow-xl"
            }`}
          >
            <div className="flex items-center justify-center gap-2 font-bold text-2xl mb-1">
              <TrendingUp className="w-7 h-7 text-emerald-500" />
              <span className={darkMode ? "text-emerald-400" : "text-emerald-600"}>
                EquityAtlas
              </span>
            </div>
            <p
              className={`text-center text-sm mb-6 ${
                darkMode ? "text-slate-400" : "text-slate-500"
              }`}
            >
              {isLogin
                ? "Sign in to access your NSE dashboard"
                : "Create your EquityAtlas account"}
            </p>

            {error && (
              <div className="mb-4 p-3 rounded-lg bg-rose-500/10 border border-rose-500/40 text-rose-500 text-sm">
                {error}
              </div>
            )}
            {info && (
              <div className="mb-4 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/40 text-emerald-600 dark:text-emerald-400 text-sm">
                {info}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {!isLogin && (
                <div>
                  <label
                    className={`block text-xs font-semibold mb-1 ${
                      darkMode ? "text-slate-400" : "text-slate-600"
                    }`}
                  >
                    Full Name
                  </label>
                  <div
                    className={`flex items-center border rounded-lg px-3 py-2.5 ${
                      darkMode
                        ? "bg-slate-950 border-slate-800"
                        : "bg-slate-50 border-slate-300"
                    }`}
                  >
                    <User className="w-4 h-4 text-slate-400 mr-2" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Enter your full name"
                      className={`bg-transparent text-sm focus:outline-none w-full ${
                        darkMode ? "text-white" : "text-slate-900"
                      }`}
                    />
                  </div>
                </div>
              )}

              <div>
                <label
                  className={`block text-xs font-semibold mb-1 ${
                    darkMode ? "text-slate-400" : "text-slate-600"
                  }`}
                >
                  Email Address
                </label>
                <div
                  className={`flex items-center border rounded-lg px-3 py-2.5 ${
                    darkMode
                      ? "bg-slate-950 border-slate-800"
                      : "bg-slate-50 border-slate-300"
                  }`}
                >
                  <Mail className="w-4 h-4 text-slate-400 mr-2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className={`bg-transparent text-sm focus:outline-none w-full ${
                      darkMode ? "text-white" : "text-slate-900"
                    }`}
                  />
                </div>
              </div>

              <div>
                <label
                  className={`block text-xs font-semibold mb-1 ${
                    darkMode ? "text-slate-400" : "text-slate-600"
                  }`}
                >
                  Password
                </label>
                <div
                  className={`flex items-center border rounded-lg px-3 py-2.5 ${
                    darkMode
                      ? "bg-slate-950 border-slate-800"
                      : "bg-slate-50 border-slate-300"
                  }`}
                >
                  <Lock className="w-4 h-4 text-slate-400 mr-2" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className={`bg-transparent text-sm focus:outline-none w-full ${
                      darkMode ? "text-white" : "text-slate-900"
                    }`}
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white font-semibold text-sm transition cursor-pointer shadow-md"
              >
                {loading ? "Verifying..." : isLogin ? "Log In" : "Create Account"}
              </button>
            </form>

            <div
              className={`mt-6 pt-5 border-t text-center text-sm ${
                darkMode
                  ? "border-slate-800 text-slate-400"
                  : "border-slate-200 text-slate-600"
              }`}
            >
              {isLogin ? (
                <>
                  Don&apos;t have an account yet?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setIsLogin(false);
                      setError("");
                      setInfo("");
                    }}
                    className="text-emerald-500 hover:underline font-semibold cursor-pointer"
                  >
                    Register once
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setIsLogin(true);
                      setError("");
                      setInfo("");
                    }}
                    className="text-emerald-500 hover:underline font-semibold cursor-pointer"
                  >
                    Log in directly
                  </button>
                </>
              )}
            </div>

            <div className="mt-4 flex items-center justify-center gap-1.5 text-xs text-slate-400">
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
              <span>Protected by JWT encryption • Auto-logout on exit</span>
            </div>
          </div>
        </div>
      )}

      <div className="text-center text-xs text-slate-400">
        EquityAtlas • NSE India Sector &amp; Stock Intelligence
      </div>
    </div>
  );
}