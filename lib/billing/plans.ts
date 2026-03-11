import type {
  JobDTO,
  PlanEntitlements,
  SubscriptionPlan,
} from "@/types/domain";

export const PLAN_ENTITLEMENTS: Record<SubscriptionPlan, PlanEntitlements> = {
  free: {
    label: "Free",
    dailyAiRequests: 10,
    maxOrganizations: 1,
    csvAnalyticsExport: false,
  },
  professional: {
    label: "Professional",
    dailyAiRequests: 50,
    maxOrganizations: 2,
    csvAnalyticsExport: true,
  },
  business: {
    label: "Business",
    dailyAiRequests: 200,
    maxOrganizations: 10,
    csvAnalyticsExport: true,
  },
  enterprise: {
    label: "Enterprise",
    dailyAiRequests: 1000,
    maxOrganizations: 100,
    csvAnalyticsExport: true,
  },
};

export function getPlanEntitlements(plan?: string | null): PlanEntitlements {
  if (plan && plan in PLAN_ENTITLEMENTS) {
    return PLAN_ENTITLEMENTS[plan as SubscriptionPlan];
  }
  return PLAN_ENTITLEMENTS.free;
}

export function computeJobMatchScore(
  userSkills: string[],
  userLocation: string | undefined,
  job: Pick<JobDTO, "title" | "description" | "requirements" | "location">
): { matchScore: number; matchedSkills: string[]; locationMatch: boolean } {
  const normalizedSkills = Array.from(
    new Set(userSkills.map((s) => s.trim()).filter(Boolean))
  );
  const haystack = [
    job.title,
    job.description,
    ...job.requirements,
  ]
    .join(" ")
    .toLowerCase();

  const matchedSkills = normalizedSkills.filter((skill) =>
    haystack.includes(skill.toLowerCase())
  );

  const skillScore =
    normalizedSkills.length > 0
      ? Math.round((matchedSkills.length / normalizedSkills.length) * 80)
      : 0;

  const locNeedle = userLocation?.trim().toLowerCase();
  const jobLoc = job.location.toLowerCase();
  const locationMatch = Boolean(
    jobLoc.includes("remote") || (locNeedle && jobLoc.includes(locNeedle))
  );
  const locationScore = locationMatch ? 20 : 0;

  return {
    matchScore: Math.min(100, skillScore + locationScore),
    matchedSkills,
    locationMatch,
  };
}
