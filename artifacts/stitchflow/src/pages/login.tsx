import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useLogin } from "@workspace/api-client-react";
import { useAuth } from "@/contexts/AuthContext";
import {
  Mail, Lock, Eye, EyeOff, ShieldCheck,
  BarChart2, Users, Bell, Scissors,
} from "lucide-react";

/* ── inline Google icon ── */
function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M17.64 9.205c0-.639-.057-1.252-.164-1.841H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615Z" fill="#4285F4"/>
      <path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18Z" fill="#34A853"/>
      <path d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332Z" fill="#FBBC05"/>
      <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58Z" fill="#EA4335"/>
    </svg>
  );
}

/* ── shop icon (store illustration) ── */
function ShopIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#4F46E5" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 9l1-6h16l1 6"/>
      <path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/>
      <path d="M5 9v11h14V9"/>
      <path d="M10 14h4v6h-4z"/>
    </svg>
  );
}

const FEATURES = [
  { icon: ShieldCheck, label: "Secure & Reliable", sub: "Your data is safe with us" },
  { icon: BarChart2,   label: "Track Everything",  sub: "Orders, customers & measurements" },
  { icon: Users,       label: "Manage Staff",       sub: "Assign roles and track performance" },
  { icon: Bell,        label: "Stay Updated",       sub: "Get alerts for orders & deliveries" },
];

export default function LoginPage() {
  const [, navigate] = useLocation();
  const { login } = useAuth();
  const [email, setEmail]       = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw]     = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError]       = useState("");

  const { mutate, isPending } = useLogin({
    mutation: {
      onSuccess: (data) => {
        login(data.token, data.user);
        navigate("/");
      },
      onError: () => {
        setError("Invalid email or password. Please try again.");
      },
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    mutate({ data: { email, password } });
  };

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center px-4 py-8 relative overflow-hidden"
      style={{
        backgroundImage: "url('/login-bg.png')",
        backgroundSize: "cover",
        backgroundPosition: "center",
        backgroundRepeat: "no-repeat",
      }}
    >
      {/* Subtle overlay to ensure card readability */}
      <div className="absolute inset-0 bg-[#f5efe8]/30 pointer-events-none" />

      <div className="relative z-10 w-full max-w-[420px] flex flex-col items-center gap-4">

        {/* ── Logo ── */}
        <div className="flex flex-col items-center gap-2 mb-1">
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center shadow-lg"
            style={{ background: "#1C2B4A" }}
          >
            <Scissors size={26} color="#C8963E" strokeWidth={2} />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight leading-none">
            <span style={{ color: "#1C2B4A" }}>Stitch</span>
            <span style={{ color: "#C8963E" }}>Flow</span>
          </h1>
          <p className="text-sm font-medium" style={{ color: "#6B5E52" }}>
            Boutique management for tailors
          </p>
        </div>

        {/* ── Card ── */}
        <div className="w-full bg-white rounded-3xl shadow-2xl px-7 py-7">

          {/* Card header */}
          <div className="flex items-center gap-4 mb-6">
            <div
              className="w-14 h-14 rounded-2xl flex items-center justify-center shrink-0"
              style={{ background: "#EEF0FF" }}
            >
              <ShopIcon />
            </div>
            <div>
              <h2 className="text-xl font-bold" style={{ color: "#1C2B4A" }}>Welcome back!</h2>
              <p className="text-sm" style={{ color: "#8A7E72" }}>Sign in to access your shop dashboard</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Email */}
            <div>
              <label className="block text-sm font-semibold mb-1.5" style={{ color: "#1C2B4A" }}>
                Email
              </label>
              <div className="relative">
                <Mail
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ color: "#4F46E5" }}
                />
                <input
                  type="email"
                  placeholder="owner@yourshop.com"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  className="w-full pl-10 pr-4 py-3 text-sm rounded-xl border outline-none transition-all"
                  style={{
                    borderColor: "#DDD8F5",
                    color: "#1C2B4A",
                    background: "#FAFAFE",
                  }}
                  onFocus={e => { e.currentTarget.style.borderColor = "#4F46E5"; e.currentTarget.style.boxShadow = "0 0 0 3px #4F46E520"; }}
                  onBlur={e => { e.currentTarget.style.borderColor = "#DDD8F5"; e.currentTarget.style.boxShadow = "none"; }}
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label className="block text-sm font-semibold mb-1.5" style={{ color: "#1C2B4A" }}>
                Password
              </label>
              <div className="relative">
                <Lock
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ color: "#4F46E5" }}
                />
                <input
                  type={showPw ? "text" : "password"}
                  placeholder="••••••••"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  className="w-full pl-10 pr-11 py-3 text-sm rounded-xl border outline-none transition-all"
                  style={{
                    borderColor: "#DDD8F5",
                    color: "#1C2B4A",
                    background: "#FAFAFE",
                  }}
                  onFocus={e => { e.currentTarget.style.borderColor = "#4F46E5"; e.currentTarget.style.boxShadow = "0 0 0 3px #4F46E520"; }}
                  onBlur={e => { e.currentTarget.style.borderColor = "#DDD8F5"; e.currentTarget.style.boxShadow = "none"; }}
                />
                <button
                  type="button"
                  onClick={() => setShowPw(p => !p)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 p-0.5 rounded transition-opacity hover:opacity-70"
                  tabIndex={-1}
                >
                  {showPw
                    ? <EyeOff size={16} style={{ color: "#9E95C0" }} />
                    : <Eye     size={16} style={{ color: "#9E95C0" }} />
                  }
                </button>
              </div>
            </div>

            {/* Remember me + Forgot password */}
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <div className="relative">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={e => setRemember(e.target.checked)}
                    className="sr-only"
                  />
                  <div
                    className="w-4 h-4 rounded flex items-center justify-center border transition-all"
                    style={{
                      background: remember ? "#4F46E5" : "#fff",
                      borderColor: remember ? "#4F46E5" : "#DDD8F5",
                    }}
                  >
                    {remember && (
                      <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
                        <path d="M1 4l3 3 5-6" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                      </svg>
                    )}
                  </div>
                </div>
                <span className="text-sm" style={{ color: "#4B4560" }}>Remember me</span>
              </label>
              <button
                type="button"
                className="text-sm font-semibold hover:underline"
                style={{ color: "#4F46E5" }}
              >
                Forgot password?
              </button>
            </div>

            {/* Error */}
            {error && (
              <p className="text-sm rounded-xl px-4 py-3" style={{ color: "#B91C1C", background: "#FEF2F2", border: "1px solid #FECACA" }}>
                {error}
              </p>
            )}

            {/* Sign in button */}
            <button
              type="submit"
              disabled={isPending}
              className="w-full py-3.5 rounded-xl text-sm font-bold text-white transition-all hover:opacity-90 active:scale-[0.98] disabled:opacity-60"
              style={{ background: "linear-gradient(135deg, #4F46E5 0%, #6366F1 100%)" }}
            >
              {isPending ? "Signing in…" : "Sign in"}
            </button>
          </form>

          {/* OR divider */}
          <div className="flex items-center gap-3 my-4">
            <div className="flex-1 h-px" style={{ background: "#EBEBEB" }} />
            <span className="text-xs font-medium" style={{ color: "#B0A9C8" }}>OR</span>
            <div className="flex-1 h-px" style={{ background: "#EBEBEB" }} />
          </div>

          {/* Google button */}
          <button
            type="button"
            className="w-full flex items-center justify-center gap-2.5 py-3 rounded-xl border text-sm font-semibold transition-all hover:bg-gray-50 active:scale-[0.98]"
            style={{ borderColor: "#E5E0F5", color: "#1C2B4A" }}
            onClick={() => alert("Google sign-in coming soon!")}
          >
            <GoogleIcon />
            Sign in with Google
          </button>

          {/* Create account */}
          <p className="text-center text-sm mt-5" style={{ color: "#8A7E72" }}>
            New shop?{" "}
            <Link href="/register" className="font-semibold hover:underline" style={{ color: "#4F46E5" }}>
              Create an account
            </Link>
          </p>
        </div>

        {/* ── Feature strip ── */}
        <div
          className="w-full rounded-2xl grid grid-cols-4 divide-x shadow-sm"
          style={{ background: "rgba(255,255,255,0.85)", borderColor: "#EDE8E3", border: "1px solid #EDE8E3" }}
        >
          {FEATURES.map(({ icon: Icon, label, sub }) => (
            <div key={label} className="flex flex-col items-center gap-1.5 px-2 py-4 text-center">
              <Icon size={22} style={{ color: "#4F46E5" }} strokeWidth={1.7} />
              <p className="text-[11px] font-bold leading-tight" style={{ color: "#1C2B4A" }}>{label}</p>
              <p className="text-[9.5px] leading-tight" style={{ color: "#9B8E83" }}>{sub}</p>
            </div>
          ))}
        </div>

        {/* ── Trust badge ── */}
        <div
          className="flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold shadow-sm"
          style={{ background: "rgba(255,255,255,0.80)", color: "#4F46E5", border: "1px solid #E0DCF8" }}
        >
          <ShieldCheck size={16} style={{ color: "#4F46E5" }} />
          Trusted by 1000+ boutique owners
        </div>
      </div>
    </div>
  );
}
