import Feed from "@/components/Feed";
import News from "@/components/News";
import Sidebar from "@/components/Sidebar";
import DirectoryTab from "@/components/DirectoryTab";
import JobsTab from "@/components/JobsTab";
import MentorshipTab from "@/components/MentorshipTab";
import EventsTab from "@/components/EventsTab";
import StartupTab from "@/components/StartupTab";
import AICoachTab from "@/components/AICoachTab";
import PerformanceTab from "@/components/PerformanceTab";
import ProfileTab from "@/components/ProfileTab";
import MessagesTab from "@/components/MessagesTab";
import BusinessTab from "@/components/BusinessTab";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { isDatabaseConfigured } from "@/lib/config/env";
import { getFeedPage, getSidebarStats } from "@/lib/serveractions";

export const dynamic = "force-dynamic";

const VALID_TABS = new Set([
  "home",
  "directory",
  "jobs",
  "mentorship",
  "events",
  "business",
  "messages",
  "profile",
  "startup",
  "ai-coach",
  "performance",
]);

interface PageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function Home({ searchParams }: PageProps) {
  const user = await getAuthenticatedUser();
  const resolvedSearchParams = await searchParams;
  const rawTab =
    typeof resolvedSearchParams?.tab === "string"
      ? resolvedSearchParams.tab
      : "home";
  const activeTab = VALID_TABS.has(rawTab) ? rawTab : "home";
  const searchQuery =
    typeof resolvedSearchParams?.q === "string"
      ? resolvedSearchParams.q.trim()
      : "";

  const databaseConfigured = isDatabaseConfigured();
  const [feedPage, stats] = await Promise.all([
    activeTab === "home"
      ? getFeedPage(searchQuery || undefined, 15)
      : Promise.resolve({ items: [], nextCursor: null, hasMore: false }),
    getSidebarStats(user?.userId),
  ]);

  const posts = feedPage.items;

  return (
    <div className="min-h-screen bg-slate-50/80 pb-12 pt-28 sm:pt-28 md:pt-20">
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-5 px-3 sm:gap-6 sm:px-5 lg:flex-row lg:gap-7 lg:px-8">
        <aside className="hidden w-full shrink-0 lg:block lg:w-[248px] xl:w-[270px]">
          <div className="sticky top-20">
            <Sidebar
              user={user}
              userPostsCount={stats.userPostsCount}
              totalLikesReceived={stats.totalLikesReceived}
              totalFeedPosts={stats.postCount}
            />
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          {activeTab === "home" && (
            <div className="flex min-w-0 flex-col gap-5 xl:flex-row xl:gap-6">
              <div className="min-w-0 flex-1">
                <Feed
                  user={user}
                  posts={posts}
                  nextCursor={feedPage.nextCursor}
                  hasMore={feedPage.hasMore}
                  searchQuery={searchQuery}
                  databaseConfigured={databaseConfigured}
                />
              </div>
              <aside className="w-full shrink-0 xl:w-[280px] 2xl:w-[320px]">
                <News stats={stats} databaseConfigured={databaseConfigured} />
              </aside>
            </div>
          )}

          {activeTab === "directory" && <DirectoryTab />}
          {activeTab === "jobs" && <JobsTab />}
          {activeTab === "mentorship" && <MentorshipTab />}
          {activeTab === "events" && <EventsTab />}
          {activeTab === "business" && <BusinessTab />}
          {activeTab === "messages" && <MessagesTab />}
          {activeTab === "profile" && <ProfileTab />}
          {activeTab === "startup" && <StartupTab />}
          {activeTab === "ai-coach" && <AICoachTab />}
          {activeTab === "performance" && <PerformanceTab />}
        </div>
      </div>
    </div>
  );
}
