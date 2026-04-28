import Link from "next/link";
import {
  Activity,
  BriefcaseBusiness,
  Building2,
  Database,
  MessageSquare,
  Rocket,
  Sparkles,
  ThumbsUp,
  Users,
} from "lucide-react";
import type { SidebarStatsDTO } from "@/lib/db/repositories/posts.repository";

interface NewsProps {
  stats: SidebarStatsDTO;
  databaseConfigured: boolean;
}

const quickExploreLinks = [
  {
    href: "/?tab=jobs",
    label: "Jobs & ATS",
    description: "Browse open roles and track applications",
    icon: BriefcaseBusiness,
  },
  {
    href: "/?tab=business",
    label: "Organizations & B2B",
    description: "Company pages, teams, and partnerships",
    icon: Building2,
  },
  {
    href: "/?tab=startup",
    label: "StartupVarsity",
    description: "Explore startups and pitch audits",
    icon: Rocket,
  },
  {
    href: "/?tab=ai-coach",
    label: "Nexivra AI Coach",
    description: "Resume analysis and career guidance",
    icon: Sparkles,
  },
  {
    href: "/?tab=performance",
    label: "Live System Telemetry",
    description: "Health status and database latency",
    icon: Activity,
  },
];

const News = ({ stats, databaseConfigured }: NewsProps) => {
  const pulseItems = [
    { label: "Members", value: stats.userCount, icon: Users },
    { label: "Posts", value: stats.postCount, icon: MessageSquare },
    { label: "Comments", value: stats.commentCount, icon: MessageSquare },
    { label: "Reactions", value: stats.likeCount, icon: ThumbsUp },
  ];

  return (
    <div className="hidden lg:block w-full space-y-4">
      <div className="w-full bg-white h-fit rounded-xl border border-gray-200 shadow-sm p-4 space-y-3">
        <div className="flex items-center justify-between border-b border-gray-100 pb-2.5">
          <h2 className="font-bold text-gray-900 text-sm tracking-tight">
            Ecosystem Pulse
          </h2>
          <Database size={14} className="text-indigo-500" aria-hidden="true" />
        </div>

        {databaseConfigured ? (
          <div className="grid grid-cols-2 gap-2.5">
            {pulseItems.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="rounded-lg bg-slate-50 border border-slate-100 px-3 py-2"
                >
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                    <Icon size={12} className="text-indigo-500" aria-hidden="true" />
                    <span>{item.label}</span>
                  </div>
                  <p className="mt-1 text-base font-bold text-slate-900 tabular-nums">
                    {item.value.toLocaleString()}
                  </p>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-slate-500 leading-relaxed">
            Database not configured. Connect Neon Postgres to display live ecosystem counts.
          </p>
        )}
      </div>

      <div className="w-full bg-white h-fit rounded-xl border border-gray-200 shadow-sm p-4 space-y-2.5">
        <div className="flex items-center justify-between border-b border-gray-100 pb-2">
          <h2 className="font-bold text-gray-900 text-sm tracking-tight">
            Quick Explore
          </h2>
        </div>

        <nav aria-label="Quick explore" className="space-y-1">
          {quickExploreLinks.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="group flex items-start gap-2.5 rounded-lg p-2 -mx-2 hover:bg-slate-50 transition-colors"
              >
                <span className="mt-0.5 rounded-md bg-indigo-50 p-1.5 text-indigo-600 group-hover:bg-indigo-100 transition-colors">
                  <Icon size={13} aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-slate-800 group-hover:text-indigo-600 transition-colors">
                    {item.label}
                  </p>
                  <p className="text-[11px] text-slate-500 leading-snug">
                    {item.description}
                  </p>
                </div>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
};

export default News;
