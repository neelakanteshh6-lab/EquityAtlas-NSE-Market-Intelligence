import { useState, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from "react-router-dom";
import axios from "axios";
import Navbar from "./components/Navbar";
import Home from "./pages/Home";
import SectorView from "./pages/SectorView";
import StockDetail from "./pages/StockDetail";
import AuthPage from "./pages/AuthPage";
import ChatWidget from "./components/ChatWidget";
import Watchlist from "./pages/Watchlist";
import SipCalculator from "./pages/SipCalculator";
import SectorCompare from "./pages/SectorCompare";

axios.interceptors.request.use((config) => {
  const token = sessionStorage.getItem("ea_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

function SecurityManager({ token, onLogout }) {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const handleLeaveSite = () => {
      sessionStorage.removeItem("ea_token");
      sessionStorage.removeItem("ea_user");
    };
    window.addEventListener("pagehide", handleLeaveSite);
    return () => window.removeEventListener("pagehide", handleLeaveSite);
  }, []);

  useEffect(() => {
    const handlePageShow = () => {
      const activeToken = sessionStorage.getItem("ea_token");
      if (!activeToken) {
        onLogout();
        navigate("/login", { replace: true });
      }
    };
    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, [navigate, onLogout]);

  useEffect(() => {
    const handlePopState = () => {
      if (window.location.pathname === "/login" && sessionStorage.getItem("ea_token")) {
        onLogout();
      }
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [location.pathname, onLogout]);

  return null;
}

export default function App() {
  // Default is White Theme (darkMode = false); user can toggle to Black (darkMode = true)
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem("ea_dark") === "true");

  const toggleDarkMode = (val) => {
    setDarkMode(val);
    localStorage.setItem("ea_dark", String(val));
  };

  const [token, setToken] = useState(() => sessionStorage.getItem("ea_token") || "");
  const [user, setUser] = useState(() => {
    try {
      const saved = sessionStorage.getItem("ea_user");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const handleLoginSuccess = (loggedInUser, newToken) => {
    sessionStorage.setItem("ea_token", newToken);
    sessionStorage.setItem("ea_user", JSON.stringify(loggedInUser));
    setUser(loggedInUser);
    setToken(newToken);
  };

  const handleLogout = () => {
    sessionStorage.removeItem("ea_token");
    sessionStorage.removeItem("ea_user");
    setToken("");
    setUser(null);
  };

  return (
    <BrowserRouter>
      <SecurityManager token={token} onLogout={handleLogout} />
      <div
        className={`min-h-screen transition-colors ${
          darkMode ? "bg-slate-950 text-slate-100" : "bg-slate-50 text-slate-900"
        }`}
      >
        {token && (
          <Navbar
            user={user}
            onLogout={handleLogout}
            darkMode={darkMode}
            setDarkMode={toggleDarkMode}
          />
        )}
        <Routes>
          <Route
            path="/login"
            element={
              token ? (
                <Navigate to="/" replace />
              ) : (
                <AuthPage
                  onLoginSuccess={handleLoginSuccess}
                  darkMode={darkMode}
                  setDarkMode={toggleDarkMode}
                />
              )
            }
          />
          <Route
            path="/"
            element={token ? <Home darkMode={darkMode} /> : <Navigate to="/login" replace />}
          />
          <Route
            path="/sector/:slug"
            element={token ? <SectorView darkMode={darkMode} /> : <Navigate to="/login" replace />}
          />
          <Route
            path="/stock/:symbol"
            element={token ? <StockDetail darkMode={darkMode} /> : <Navigate to="/login" replace />}
          />
          <Route
            path="/watchlist"
            element={token ? <Watchlist darkMode={darkMode} /> : <Navigate to="/login" replace />}
          />
          <Route
            path="/sip-calculator"
            element={token ? <SipCalculator darkMode={darkMode} /> : <Navigate to="/login" replace />}
          />
          <Route
            path="/compare"
            element={token ? <SectorCompare darkMode={darkMode} /> : <Navigate to="/login" replace />}
          />
          <Route
            path="*"
            element={<Navigate to={token ? "/" : "/login"} replace />}
          />
        </Routes>
        {token && <ChatWidget darkMode={darkMode} />}
      </div>
    </BrowserRouter>
  );
}