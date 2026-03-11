"use client";

import {
  Activity,
  BriefcaseBusiness,
  Building2,
  Calendar,
  GraduationCap,
  Home,
  MessageSquare,
  Rocket,
  Sparkles,
  UserCircle,
  Users,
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
  {
    src: "/?tab=ai-coach",
    icon: <Sparkles size={18} className="text-indigo-500" />,
    text: "AI Coach",
    tab: "ai-coach",
  },
  {
    src: "/?tab=profile",
    icon: <UserCircle size={18} />,
    text: "Profile",
    tab: "profile",
  },
  {
    src: "/?tab=performance",
    icon: <Activity size={18} className="text-emerald-500" />,
    text: "Metrics",
    tab: "performance",
  },
];

const NavItemsContent = ({ mobile = false }: { mobile?: boolean }) => {
  const searchParams = useSearchParams();
  const activeTab = searchParams?.get("tab") || "home";

  return (
    <nav
      aria-label={mobile ? "Mobile navigation" : "Primary navigation"}
      className={
        mobile
          ? "flex items-center gap-4 overflow-x-auto px-3 py-1.5 border-t border-gray-100 bg-white no-scrollbar"
          : "flex gap-4 lg:gap-5 items-center"
      }
    >
      {navItemsList.map((navItem) => {
        const isActive = activeTab === navItem.tab;
        return (
          <Link
            key={navItem.tab}
            href={navItem.src}
            className={`flex flex-col items-center cursor-pointer transition-colors flex-shrink-0 ${
              isActive
                ? "text-indigo-600 font-semibold border-b-2 border-indigo-600 pb-0.5"
                : "text-gray-500 hover:text-gray-900 pb-0.5"
            }`}
          >
            <span className={isActive ? "text-indigo-600" : "text-gray-500"}>
              {navItem.icon}
            </span>
            <span className={mobile ? "text-[10px] mt-0.5" : "text-[10px] mt-0.5 hidden lg:block"}>
              {navItem.text}
            </span>
          </Link>
        );
      })}
    </nav>
  );
};

const NavItems = ({ mobile = false }: { mobile?: boolean }) => {
  return (
    <Suspense fallback={<div className="text-xs text-gray-400">Loading...</div>}>
      <NavItemsContent mobile={mobile} />
    </Suspense>
  );
};

export default NavItems;
