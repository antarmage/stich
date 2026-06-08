import { ReactNode, useState } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard, ClipboardList, Users, UserCog, Package,
  LogOut, Menu, Scissors, Ruler, Factory, Receipt, Palette,
  BarChart3, Settings, Gem, HelpCircle, ConciergeBell, Tag,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

type NavEntry =
  | { kind: "link"; href: string; icon: React.ElementType; label: string; badge?: string }
  | { kind: "divider" };

const ownerNav: NavEntry[] = [
  { kind: "link", href: "/",            icon: LayoutDashboard, label: "Dashboard" },
  { kind: "link", href: "/orders",      icon: ClipboardList,   label: "Orders" },
  { kind: "link", href: "/production",  icon: Factory,         label: "Production" },
  { kind: "link", href: "/receptionist", icon: ConciergeBell,   label: "Front Desk" },
  { kind: "link", href: "/tailor",      icon: Scissors,        label: "Master Tailor" },
  { kind: "link", href: "/customers",   icon: Users,           label: "Customers" },
  { kind: "link", href: "/measurements", icon: Ruler,           label: "Measurements" },
  { kind: "link", href: "/inventory",   icon: Package,         label: "Inventory" },
  { kind: "link", href: "/pricing",     icon: Tag,             label: "Pricing" },
  { kind: "link", href: "/invoices",    icon: Receipt,         label: "Billing" },
  { kind: "link", href: "/designs",     icon: Palette,         label: "Designs", badge: "NEW" },
  { kind: "link", href: "/reports",     icon: BarChart3,       label: "Reports" },
  { kind: "divider" },
  { kind: "link", href: "/staff",       icon: UserCog,         label: "Staff" },
  { kind: "link", href: "/settings",    icon: Settings,        label: "Settings" },
];

const staffNav: NavEntry[] = [
  { kind: "link", href: "/",           icon: LayoutDashboard, label: "Dashboard" },
  { kind: "link", href: "/production", icon: Factory,         label: "Production" },
];

const receptionistNav: NavEntry[] = [
  { kind: "link", href: "/receptionist", icon: ConciergeBell, label: "Front Desk" },
  { kind: "link", href: "/orders",       icon: ClipboardList, label: "New Order" },
  { kind: "link", href: "/invoices",     icon: Receipt,       label: "Billing" },
];

function NavItem({ href, icon: Icon, label, badge, onClick }: {
  href: string; icon: React.ElementType; label: string; badge?: string; onClick?: () => void;
}) {
  const [location] = useLocation();
  const isActive = href === "/" ? location === "/" : location.startsWith(href);
  return (
    <Link href={href} onClick={onClick}
      className={cn(
        "flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors",
        isActive
          ? "bg-white/10 text-white"
          : "text-white/60 hover:text-white hover:bg-white/8"
      )}>
      <Icon size={16} />
      <span className="flex-1">{label}</span>
      {badge && (
        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#C8963E] text-white leading-none">
          {badge}
        </span>
      )}
    </Link>
  );
}

export function Layout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isOwner = user?.role === "owner";
  const isReceptionist = user?.role === "receptionist";
  const navItems = isOwner ? ownerNav : isReceptionist ? receptionistNav : staffNav;

  const initials = user?.name
    ? user.name.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2)
    : "SF";

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#1C2B4A]">
      {/* Logo */}
      <div className="px-4 pt-5 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#C8963E] flex items-center justify-center shrink-0">
            <Scissors size={15} className="text-white" />
          </div>
          <span className="text-white font-bold text-[15px]">StitchFlow</span>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 space-y-0.5 overflow-y-auto pb-2">
        {navItems.map((entry, i) =>
          entry.kind === "divider" ? (
            <div key={i} className="my-2 border-t border-white/10" />
          ) : (
            <NavItem key={entry.href + entry.label} {...entry} onClick={() => setMobileOpen(false)} />
          )
        )}
      </nav>

      {/* Upgrade to Pro */}
      <div className="px-3 pb-3">
        <div className="rounded-xl bg-gradient-to-br from-[#C8963E]/20 to-[#C8963E]/5 border border-[#C8963E]/25 p-3">
          <div className="flex items-center gap-2 mb-1.5">
            <Gem size={14} className="text-[#C8963E]" />
            <span className="text-white text-[12px] font-bold">Upgrade to Pro</span>
          </div>
          <p className="text-white/50 text-[11px] leading-relaxed mb-2.5">
            Unlock advanced reports, ETA tracking, and more.
          </p>
          <button className="w-full py-1.5 rounded-lg bg-[#C8963E] text-white text-[12px] font-semibold hover:bg-[#b07e30] transition-colors">
            Upgrade Now
          </button>
        </div>

        <button className="w-full flex items-center gap-2 mt-2.5 px-1 py-1 text-white/40 hover:text-white/70 transition-colors text-[11px]">
          <HelpCircle size={13} />
          Need Help? <span className="text-[#C8963E] underline underline-offset-2">Contact Support</span>
        </button>
      </div>

      {/* User + logout */}
      <div className="border-t border-white/10 px-3 py-3 flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-full bg-[#C8963E] flex items-center justify-center text-white text-[12px] font-bold shrink-0">
          {initials}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-white text-[12px] font-medium truncate leading-tight">{user?.name}</p>
          <p className="text-white/40 text-[11px] capitalize leading-tight">{user?.role}</p>
        </div>
        <button onClick={logout} className="text-white/40 hover:text-white transition-colors" title="Sign out">
          <LogOut size={15} />
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen bg-[#F8F6F3] overflow-hidden">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex flex-col w-[200px] shrink-0">
        {sidebarContent}
      </aside>

      {/* Mobile sidebar overlay */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/40" onClick={() => setMobileOpen(false)} />
          <aside className="relative flex flex-col w-[200px] z-10">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main content */}
      <main className="flex-1 flex flex-col overflow-hidden">
        {/* Mobile header */}
        <div className="lg:hidden flex items-center gap-3 px-4 py-3 bg-[#1C2B4A] border-b border-white/10">
          <Button variant="ghost" size="icon" className="text-white"
            onClick={() => setMobileOpen(true)}>
            <Menu size={20} />
          </Button>
          <div className="flex items-center gap-2">
            <Scissors size={15} className="text-[#C8963E]" />
            <span className="text-white font-bold text-sm">StitchFlow</span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {children}
        </div>
      </main>
    </div>
  );
}
