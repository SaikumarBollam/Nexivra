"use client";

import {
  Activity, BriefcaseBusiness, Building2, Calendar, GraduationCap,
  Home, MessageSquare, Rocket, Sparkles, UserCircle, Users,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import React, { Suspense } from "react";

interface NavItem {
  src: string;
  icon: React.ReactNode;
  text: string;
  tab: string;
}

const navItemsList: NavItem[] = [
  { src: "/?tab=home", icon: <Home size={18} />, text: "Feed", tab: "home" },
  { src: "/?tab=directory", icon: <Users size={18} />, text: "Network", tab: "directory" },
  { src: "/?tab=jobs", icon: <BriefcaseBusiness size={18} />, text: "Jobs", tab: "jobs" },
  { src: "/?tab=mentorship", icon: <GraduationCap size={18} />, text: "Mentors", tab: "mentorship" },
  { src: "/?tab=events", icon: <Calendar size={18} />, text: "Events", tab: "events" },
  { src: "/?tab=business", icon: <Building2 size={18} />, text: "Business", tab: "business" },
  { src: "/?tab=messages", icon: <MessageSquare size={18} />, text: "Messages", tab: "messages" },
  { src: "/?tab=startup", icon: <Rocket size={18} />, text: "Startups", tab: "startup" },
  { src: "/?tab=ai-coach", icon: <Sparkles size={18} className="text-indigo-500" />, text: "AI Coach", tab: "ai-coach" },
  { src: "/?tab=profile", icon: <UserCircle size={18} />, text: "Profile", tab: "profile" },
  { src: "/?tab=performance", icon: <Activity size={18} className="text-emerald-500" />, text: "Metrics", tab: "performance" },
];

const NavItemsContent = ({ mobile = false }: { mobile?: boolean }) => {
  const searchParams = useSearchParams();
  const activeTab = searchParams?.get("tab") || "home";

  return (
    <nav
      aria-label={mobile ? "Mobile navigation" : "Primary navigation"}
      className={mobile
        ? "no-scrollbar flex items-center gap-1 overflow-x-auto overscroll-x-contain px-2 py-1.5"
        : "flex items-center gap-1"}
    >
      {navItemsList.map((navItem) => {
        const isActive = activeTab === navItem.tab;
        return (
          <Link
            key={navItem.tab}
            href={navItem.src}
            aria-current={isActive ? "page" : undefined}
            title={navItem.text}
            className={mobile
              ? `flex min-w-[62px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1.5 text-[10px] transition-colors ${isActive ? "bg-indigo-50 font-semibold text-indigo-700" : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"}`
              : `flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs transition-colors ${isActive ? "bg-indigo-50 font-semibold text-indigo-700" : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"}`}
          >
            <span className={isActive ? "text-indigo-600" : "text-current"}>{navItem.icon}</span>
            <span className={mobile ? "whitespace-nowrap" : "hidden 2xl:inline"}>{navItem.text}</span>
          </Link>
        );
      })}
    </nav>
  );
};

const NavItems = ({ mobile = false }: { mobile?: boolean }) => (
  <Suspense fallback={<div className="px-3 py-2 text-xs text-slate-400">Loading navigation…</div>}>
    <NavItemsContent mobile={mobile} />
  </Suspense>
);

export default NavItems;
