import { computeJobMatchScore } from "@/lib/billing/plans";
import { listJobs } from "@/lib/db/repositories/jobs.repository";
import { listOrganizations } from "@/lib/db/repositories/organizations.repository";
import { listPosts } from "@/lib/db/repositories/posts.repository";
import { listStartups } from "@/lib/db/repositories/startups.repository";
import {
  getUserById,
  listDirectoryMembers,
} from "@/lib/db/repositories/users.repository";
import type { GlobalSearchResultDTO, JobMatchDTO } from "@/types/domain";

export async function runGlobalSearch(params: {
  query: string;
  viewerId?: string;
  limitPerCategory?: number;
}): Promise<GlobalSearchResultDTO> {
  const limit = Math.min(Math.max(params.limitPerCategory ?? 5, 1), 20);
  const [postsPage, members, jobs, organizations, startups] = await Promise.all([
    listPosts({ limit, searchQuery: params.query }),
    listDirectoryMembers({ viewerId: params.viewerId, searchQuery: params.query, limit }),
    listJobs({ viewerId: params.viewerId, searchQuery: params.query, limit }),
    listOrganizations({ viewerId: params.viewerId, searchQuery: params.query, limit }),
    listStartups({ searchQuery: params.query, limit }),
  ]);

  return {
    query: params.query,
    posts: postsPage.items,
    members,
    jobs,
    organizations,
    startups,
  };
}

export async function getRecommendedJobsForUser(
  userId: string,
  limit = 10
): Promise<JobMatchDTO[]> {
  const [profile, openJobs] = await Promise.all([
    getUserById(userId),
    listJobs({ viewerId: userId, limit: 50 }),
  ]);

  const userSkills = profile?.skills ?? [];
  const userLocation = profile?.location;

  const candidates = openJobs.filter((job) => !job.hasApplied && !job.isOwner);
  const scored = candidates.map((job) => {
    const score = computeJobMatchScore(userSkills, userLocation, job);
    return {
      job,
      ...score,
    };
  });

  scored.sort((a, b) => b.matchScore - a.matchScore);
  return scored.slice(0, Math.min(Math.max(limit, 1), 25));
}
