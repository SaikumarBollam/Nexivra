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
    <div className="pt-28 md:pt-20 pb-10 min-h-screen bg-gray-50/50">
      <div className="max-w-6xl mx-auto flex flex-col md:flex-row justify-between gap-6 px-4">
        <div className="w-full md:w-[22%] flex-shrink-0">
          <Sidebar
            user={user}
            userPostsCount={userPosts.length}
            totalLikesReceived={totalLikesReceived}
            totalFeedPosts={posts.length}
          />
        </div>

        <div className="flex-1 min-w-0">
          {activeTab === "home" && (
            <div className="flex flex-col lg:flex-row gap-6">
              <div className="flex-1 min-w-0">
                <Feed
                  user={user}
                  posts={posts}
                  nextCursor={feedPage.nextCursor}
                  hasMore={feedPage.hasMore}
                  searchQuery={searchQuery}
                  databaseConfigured={databaseConfigured}
                />
              </div>
              <div className="w-full lg:w-[32%] flex-shrink-0">
                <News />
              </div>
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
