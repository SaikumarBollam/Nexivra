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
import { getFeedPage } from "@/lib/serveractions";

export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: { [key: string]: string | string[] | undefined };
}

export default async function Home({ searchParams }: PageProps) {
  const user = await getAuthenticatedUser();
  const activeTab =
    typeof searchParams?.tab === "string" ? searchParams.tab : "home";
  const searchQuery =
    typeof searchParams?.q === "string" ? searchParams.q.trim() : "";

  const databaseConfigured = isDatabaseConfigured();
  const feedPage =
    activeTab === "home" || user
      ? await getFeedPage(searchQuery || undefined, 15)
      : { items: [], nextCursor: null, hasMore: false };

  const posts = feedPage.items;
  const userPosts = user
    ? posts.filter((post) => post.user.userId === user.userId)
    : [];
  const totalLikesReceived = userPosts.reduce(
    (sum, post) => sum + (post.likes?.length ?? 0),
    0
  );

  return (
    <div className="min-h-screen bg-slate-50/80 pb-12 pt-28 sm:pt-28 md:pt-20">
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-5 px-3 sm:gap-6 sm:px-5 lg:flex-row lg:gap-7 lg:px-8">
        <aside className="hidden w-full shrink-0 lg:block lg:w-[248px] xl:w-[270px]">
          <div className="sticky top-20">
            <Sidebar
              user={user}
              userPostsCount={userPosts.length}
              totalLikesReceived={totalLikesReceived}
              totalFeedPosts={posts.length}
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
                <News />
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
