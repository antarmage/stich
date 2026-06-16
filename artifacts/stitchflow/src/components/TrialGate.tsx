import { useAuth } from "@/contexts/AuthContext";
import { Scissors, Lock, Mail } from "lucide-react";

function daysLeft(iso: string): number {
  return Math.ceil((new Date(iso).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
}

export function TrialGate({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();

  const trialEndsAt = user?.trialEndsAt ?? null;

  if (!trialEndsAt) return <>{children}</>;

  const remaining = daysLeft(trialEndsAt);
  const expired = remaining <= 0;

  if (!expired) return <>{children}</>;

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8F6F3] p-6">
      <div className="max-w-md w-full text-center">
        <div className="w-16 h-16 rounded-2xl bg-[#1C2B4A] flex items-center justify-center mx-auto mb-6">
          <Scissors size={28} className="text-[#C8963E]" />
        </div>

        <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-5">
          <Lock size={20} className="text-red-500" />
        </div>

        <h1 className="text-2xl font-bold text-[#1C2B4A] mb-2">Free trial ended</h1>
        <p className="text-gray-500 text-sm mb-1">
          Your 14-day free trial expired on <span className="font-semibold text-[#1C2B4A]">{formatDate(trialEndsAt)}</span>.
        </p>
        <p className="text-gray-500 text-sm mb-8">
          Reach out to activate your subscription and get back to managing your shop.
        </p>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 mb-4 text-left space-y-3">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">What's waiting for you</p>
          {["All your orders & customers", "Measurements & production floor", "Invoices & revenue reports", "Staff management"].map(f => (
            <div key={f} className="flex items-center gap-2 text-sm text-[#1C2B4A]">
              <div className="w-1.5 h-1.5 rounded-full bg-[#C8963E]" />
              {f}
            </div>
          ))}
        </div>

        <a
          href="mailto:hello@stitchflow.app?subject=Activate subscription"
          className="flex items-center justify-center gap-2 w-full py-3 rounded-xl bg-[#1C2B4A] text-white font-semibold text-sm hover:bg-[#243452] transition-colors mb-3"
        >
          <Mail size={15} />
          Contact us to subscribe
        </a>

        <button
          onClick={logout}
          className="text-sm text-gray-400 hover:text-gray-600 transition-colors"
        >
          Sign out
        </button>
      </div>
    </div>
  );
}

export function TrialBanner() {
  const { user } = useAuth();
  const trialEndsAt = user?.trialEndsAt ?? null;
  if (!trialEndsAt) return null;
  const remaining = daysLeft(trialEndsAt);
  if (remaining <= 0 || remaining > 7) return null;

  const urgent = remaining <= 2;
  return (
    <div className={`w-full text-center text-xs font-medium py-1.5 px-4 ${urgent ? "bg-red-600 text-white" : "bg-[#C8963E] text-white"}`}>
      {remaining === 1
        ? "Your free trial expires tomorrow — contact us to continue."
        : `${remaining} days left in your free trial — contact us to subscribe.`}
    </div>
  );
}
