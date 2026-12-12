import { useState, useRef, useEffect } from "react";
import axios from "axios";
import { MessageSquare, X, Send, Bot, Sparkles } from "lucide-react";

const QUICK_PROMPTS = [
  "Top gainers",
  "Top losers",
  "Price of TCS",
  "List sectors",
];

export default function ChatWidget({ darkMode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([
    {
      sender: "bot",
      text: "Welcome to EquityAtlas AI! Ask me about any NSE stock symbol, top gainers, losers, or sector stats.",
    },
  ]);

  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isOpen]);

  const sendMessage = async (textToSend) => {
    const clean = textToSend.trim();
    if (!clean || loading) return;

    setMessages((prev) => [...prev, { sender: "user", text: clean }]);
    setInput("");
    setLoading(true);

    try {
      const token = sessionStorage.getItem("ea_token");
      const res = await axios.post(
        "https://equity-atlas-nse-market-intelligence-b29v-eafc884y6.vercel.app/docs#//api/chat",
        { message: clean },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setMessages((prev) => [...prev, { sender: "bot", text: res.data.reply }]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { sender: "bot", text: "Sorry, I couldn't reach the market server right now." },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-6 right-6 z-50">
      {/* Expanded Chat Window */}
      {isOpen ? (
        <div
          className={`w-80 sm:w-96 rounded-2xl border shadow-2xl overflow-hidden flex flex-col transition-colors ${
            darkMode
              ? "bg-slate-900 border-slate-700 text-slate-100"
              : "bg-white border-slate-200 text-slate-900"
          }`}
          style={{ height: "460px" }}
        >
          {/* Header */}
          <div className="bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-3.5 text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1.5 bg-white/15 rounded-lg">
                <Bot className="w-5 h-5 text-amber-300" />
              </div>
              <div>
                <div className="text-sm font-bold leading-tight">EquityAtlas Assistant</div>
                <div className="text-[11px] text-emerald-100 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-300 animate-pulse" />
                  <span>Live NSE Market Helper</span>
                </div>
              </div>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="p-1 rounded-lg hover:bg-white/15 transition cursor-pointer"
              title="Close Chatbot"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Messages Feed */}
          <div
            className={`flex-1 overflow-y-auto p-4 space-y-3 text-sm ${
              darkMode ? "bg-slate-950/60" : "bg-slate-50"
            }`}
          >
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${m.sender === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[82%] px-3.5 py-2.5 rounded-2xl whitespace-pre-line leading-relaxed ${
                    m.sender === "user"
                      ? "bg-emerald-500 text-white rounded-br-sm font-medium"
                      : darkMode
                      ? "bg-slate-800 text-slate-100 border border-slate-700 rounded-bl-sm"
                      : "bg-white text-slate-800 border border-slate-200 shadow-sm rounded-bl-sm"
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div
                  className={`px-3.5 py-2 rounded-2xl text-xs ${
                    darkMode ? "bg-slate-800 text-slate-400" : "bg-white text-slate-500 border border-slate-200"
                  }`}
                >
                  Checking NSE data...
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Quick Suggestion Pills */}
          <div
            className={`px-3 py-2 border-t flex gap-1.5 overflow-x-auto ${
              darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-100"
            }`}
          >
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => sendMessage(q)}
                className={`shrink-0 text-[11px] font-medium px-2.5 py-1 rounded-full border transition cursor-pointer ${
                  darkMode
                    ? "bg-slate-800 border-slate-700 text-emerald-400 hover:bg-slate-700"
                    : "bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100"
                }`}
              >
                {q}
              </button>
            ))}
          </div>

          {/* Input Box */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className={`p-3 border-t flex items-center gap-2 ${
              darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"
            }`}
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about a stock or sector..."
              className={`flex-1 text-xs sm:text-sm px-3 py-2 rounded-xl border focus:outline-none focus:border-emerald-500 ${
                darkMode
                  ? "bg-slate-950 border-slate-700 text-white"
                  : "bg-slate-50 border-slate-300 text-slate-900"
              }`}
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="p-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white transition cursor-pointer disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      ) : (
        /* Floating Launcher Button */
        <button
          onClick={() => setIsOpen(true)}
          className="flex items-center gap-2.5 px-5 py-3.5 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-semibold text-sm shadow-xl transition transform hover:scale-105 cursor-pointer"
        >
          <Sparkles className="w-4 h-4 text-amber-300" />
          <MessageSquare className="w-5 h-5" />
          <span>Ask EquityAtlas AI</span>
        </button>
      )}
    </div>
  );
}