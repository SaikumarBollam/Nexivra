"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  BarChart3,
  Building2,
  Check,
  Download,
  ExternalLink,
  Handshake,
  Loader2,
  MapPin,
  Plus,
  Search,
  Send,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useCurrentSession } from "@/components/auth/AuthProvider";
import ProfilePhoto from "@/components/shared/ProfilePhoto";
import type {
  OrganizationAnalyticsDTO,
  OrganizationDTO,
  OrganizationMemberDTO,
  PartnershipDTO,
  PartnershipType,
} from "@/types/domain";

const SIZE_BANDS = ["1-10", "11-50", "51-200", "201-1000", "1000+"] as const;

export default function BusinessTab() {
  const { isSignedIn } = useCurrentSession();
  const [orgs, setOrgs] = useState<OrganizationDTO[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [creating, setCreating] = useState(false);

  // Create org form
  const [name, setName] = useState("");
  const [industry, setIndustry] = useState("");
  const [website, setWebsite] = useState("");
  const [location, setLocation] = useState("");
  const [sizeBand, setSizeBand] = useState<string>("1-10");
  const [description, setDescription] = useState("");
  const [productsText, setProductsText] = useState("");

  // Active workspace panel
  const [selectedOrg, setSelectedOrg] = useState<OrganizationDTO | null>(null);
  const [workspaceTab, setWorkspaceTab] = useState<"analytics" | "team" | "partnerships">("analytics");
  const [analytics, setAnalytics] = useState<OrganizationAnalyticsDTO | null>(null);
  const [members, setMembers] = useState<OrganizationMemberDTO[]>([]);
  const [partnerships, setPartnerships] = useState<PartnershipDTO[]>([]);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);

  // Add member form
  const [memberUserId, setMemberUserId] = useState("");
  const [memberRole, setMemberRole] = useState<"admin" | "recruiter" | "member">("member");

  // Send B2B partnership proposal form
  const [targetOrgId, setTargetOrgId] = useState("");
  const [proposalType, setProposalType] = useState<PartnershipType>("partnership");
  const [proposalMsg, setProposalMsg] = useState("");

  const fetchOrganizations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (searchTerm.trim()) params.set("q", searchTerm.trim());
      const res = await fetch(`/api/organizations?${params.toString()}`, { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error?.message || "Unable to load organizations.");
        setOrgs([]);
        return;
      }
      setOrgs(Array.isArray(data?.organizations) ? data.organizations : []);
    } catch {
      setError("Network error while loading organizations.");
    } finally {
      setLoading(false);
    }
  }, [searchTerm]);

  useEffect(() => {
    const timer = setTimeout(fetchOrganizations, 200);
    return () => clearTimeout(timer);
  }, [fetchOrganizations]);

  const loadWorkspace = useCallback(async (org: OrganizationDTO) => {
    setSelectedOrg(org);
    setLoadingWorkspace(true);
    setAnalytics(null);
    setMembers([]);
    setPartnerships([]);

    try {
      const [membersRes, partnershipsRes, analyticsRes] = await Promise.all([
        fetch(`/api/organizations/${encodeURIComponent(org.id)}/members`, { cache: "no-store" }),
        fetch(`/api/organizations/${encodeURIComponent(org.id)}/partnerships`, { cache: "no-store" }),
        org.viewerRole && ["owner", "admin", "recruiter"].includes(org.viewerRole)
          ? fetch(`/api/organizations/${encodeURIComponent(org.id)}/analytics`, { cache: "no-store" })
          : Promise.resolve(null),
      ]);

      if (membersRes.ok) {
        const d = await membersRes.json();
        setMembers(Array.isArray(d?.members) ? d.members : []);
      }
      if (partnershipsRes.ok) {
        const d = await partnershipsRes.json();
        setPartnerships(Array.isArray(d?.partnerships) ? d.partnerships : []);
      }
      if (analyticsRes && analyticsRes.ok) {
        setAnalytics((await analyticsRes.json()) as OrganizationAnalyticsDTO);
      }
    } catch {
      toast.error("Unable to load organization workspace.");
    } finally {
      setLoadingWorkspace(false);
    }
  }, []);

  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      toast.error("Please sign in to create an organization.");
      return;
    }
    setCreating(true);
    try {
      const res = await fetch("/api/organizations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          industry: industry.trim() || undefined,
          website: website.trim() || undefined,
          location: location.trim() || undefined,
          sizeBand,
          description: description.trim(),
          productsServices: productsText
            .split(",")
            .map((p) => p.trim())
            .filter(Boolean),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(data?.error?.message || "Failed to create organization.");
        return;
      }
      toast.success(`Organization "${name}" created.`);
      setOrgs((prev) => [data as OrganizationDTO, ...prev]);
      setName("");
      setIndustry("");
      setWebsite("");
      setLocation("");
      setDescription("");
      setProductsText("");
      setShowCreateForm(false);
    } catch {
      toast.error("Network error while creating organization.");
    } finally {
      setCreating(false);
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrg || !memberUserId.trim()) return;
    try {
      const res = await fetch(
        `/api/organizations/${encodeURIComponent(selectedOrg.id)}/members`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId: memberUserId.trim(), role: memberRole }),
        }
      );
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(data?.error?.message || "Unable to update member role.");
        return;
      }
      toast.success("Workspace member updated.");
      setMemberUserId("");
      loadWorkspace(selectedOrg);
    } catch {
      toast.error("Network error while updating member.");
    }
  };

  const handleSendPartnership = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrg || !targetOrgId) return;
    try {
      const res = await fetch(
        `/api/organizations/${encodeURIComponent(selectedOrg.id)}/partnerships`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            targetOrgId,
            proposalType,
            message: proposalMsg.trim(),
          }),
        }
      );
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(data?.error?.message || "Failed to send partnership proposal.");
        return;
      }
      toast.success("B2B partnership proposal sent.");
      setTargetOrgId("");
      setProposalMsg("");
      loadWorkspace(selectedOrg);
    } catch {
      toast.error("Network error while sending proposal.");
    }
  };

  const handleRespondPartnership = async (
    partnershipId: string,
    status: "accepted" | "rejected"
  ) => {
    if (!selectedOrg) return;
    try {
      const res = await fetch(
        `/api/organizations/${encodeURIComponent(selectedOrg.id)}/partnerships/${encodeURIComponent(partnershipId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        }
      );
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(data?.error?.message || "Unable to respond to proposal.");
        return;
      }
      toast.success(`Proposal ${status}.`);
      loadWorkspace(selectedOrg);
    } catch {
      toast.error("Network error while updating proposal.");
    }
  };

  const otherOrgs = orgs.filter((o) => o.id !== selectedOrg?.id);
  const canAdminSelected = Boolean(
    selectedOrg?.viewerRole && ["owner", "admin"].includes(selectedOrg.viewerRole)
  );

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-3 border-b border-gray-100 pb-4">
        <div>
          <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <Building2 className="text-indigo-600" size={24} />
            Organizations &amp; B2B Hub
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            Create company pages, manage workspace roles, discover partners, and export live analytics.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (!isSignedIn) {
              toast.error("Please sign in to create an organization.");
              return;
            }
            setShowCreateForm((v) => !v);
          }}
          className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold px-4 py-2 rounded-lg flex items-center gap-1.5 shadow-sm"
        >
          <Plus size={16} /> Create Organization
        </button>
      </div>

      {showCreateForm && (
        <form
          onSubmit={handleCreateOrg}
          className="bg-indigo-50/40 border border-indigo-100 rounded-xl p-5 space-y-3"
        >
          <h3 className="text-sm font-bold text-indigo-900">New Organization Page</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="Organization Name *"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              minLength={2}
              className="text-xs p-2.5 border border-gray-200 rounded-lg bg-white"
            />
            <input
              type="text"
              placeholder="Industry (e.g. FinTech, SaaS)"
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              className="text-xs p-2.5 border border-gray-200 rounded-lg bg-white"
            />
            <input
              type="url"
              placeholder="Website URL (https://...)"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              className="text-xs p-2.5 border border-gray-200 rounded-lg bg-white"
            />
            <input
              type="text"
              placeholder="Headquarters Location"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="text-xs p-2.5 border border-gray-200 rounded-lg bg-white"
            />
            <select
              value={sizeBand}
              onChange={(e) => setSizeBand(e.target.value)}
              className="text-xs p-2.5 border border-gray-200 rounded-lg bg-white"
            >
              {SIZE_BANDS.map((band) => (
                <option key={band} value={band}>
                  {band} employees
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Products / Services (comma separated)"
              value={productsText}
              onChange={(e) => setProductsText(e.target.value)}
              className="text-xs p-2.5 border border-gray-200 rounded-lg bg-white"
            />
          </div>
          <textarea
            placeholder="Company overview and collaboration focus * (min 10 chars)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
            minLength={10}
            rows={3}
            className="w-full text-xs p-2.5 border border-gray-200 rounded-lg bg-white"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="px-3 py-1.5 border border-gray-200 rounded-lg text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="px-4 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-semibold flex items-center gap-1 disabled:opacity-50"
            >
              {creating ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
              Create Page
            </button>
          </div>
        </form>
      )}

      {selectedOrg && (
        <div className="border border-indigo-200 rounded-xl bg-slate-50/50 p-5 space-y-4">
          <div className="flex flex-wrap justify-between items-center gap-2 border-b border-gray-200 pb-3">
            <div>
              <h3 className="font-bold text-gray-900 text-base">
                {selectedOrg.name} Workspace
              </h3>
              <p className="text-[11px] text-indigo-600 font-semibold uppercase">
                Your Role: {selectedOrg.viewerRole}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedOrg(null)}
              className="text-xs text-gray-500 hover:text-gray-900 flex items-center gap-1"
            >
              <X size={14} /> Close
            </button>
          </div>

          <div className="flex gap-2 border-b border-gray-200 pb-2 text-xs font-semibold">
            {(["analytics", "team", "partnerships"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setWorkspaceTab(tab)}
                className={`px-3 py-1.5 rounded-lg capitalize ${
                  workspaceTab === tab
                    ? "bg-indigo-600 text-white"
                    : "text-gray-600 hover:bg-white"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {loadingWorkspace ? (
            <div className="flex justify-center py-8">
              <Loader2 className="w-5 h-5 animate-spin text-gray-400" />
            </div>
          ) : workspaceTab === "analytics" ? (
            analytics ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {[
                    { label: "Team Members", value: analytics.memberCount },
                    { label: "Open Jobs", value: analytics.openJobsCount },
                    { label: "Total Applications", value: analytics.totalApplications },
                    { label: "Accepted Partners", value: analytics.partnershipsAccepted },
                  ].map((stat) => (
                    <div key={stat.label} className="bg-white border border-gray-200 rounded-xl p-4">
                      <p className="text-[10px] uppercase font-bold text-gray-400">{stat.label}</p>
                      <p className="text-2xl font-black text-gray-900 mt-1">{stat.value}</p>
                    </div>
                  ))}
                </div>
                <div className="flex justify-between items-center bg-white border border-gray-200 rounded-lg px-4 py-3 text-xs">
                  <span className="text-gray-500">
                    Pending B2B Proposals: <strong className="text-gray-900">{analytics.partnershipsPending}</strong>
                  </span>
                  <a
                    href={`/api/organizations/${encodeURIComponent(selectedOrg.id)}/analytics?format=csv`}
                    className="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold px-3 py-1.5 rounded-lg"
                  >
                    <Download size={13} /> Export CSV Report
                  </a>
                </div>
              </div>
            ) : (
              <p className="text-xs text-gray-500 py-4">
                Analytics access requires Owner, Admin, or Recruiter role.
              </p>
            )
          ) : workspaceTab === "team" ? (
            <div className="space-y-4">
              <div className="space-y-2">
                {members.map((m) => (
                  <div
                    key={m.userId}
                    className="bg-white border border-gray-200 rounded-lg p-3 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5">
                      <ProfilePhoto src={m.profilePhoto} className="w-8 h-8" />
                      <div>
                        <p className="text-xs font-bold text-gray-900">{m.name}</p>
                        <p className="text-[10px] text-gray-400 font-mono">{m.userId}</p>
                      </div>
                    </div>
                    <span className="text-[10px] font-bold uppercase bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded">
                      {m.role}
                    </span>
                  </div>
                ))}
              </div>
              {canAdminSelected && (
                <form onSubmit={handleAddMember} className="flex flex-wrap gap-2 bg-white border border-gray-200 p-3 rounded-lg">
                  <input
                    type="text"
                    placeholder="Member User ID (from Clerk)"
                    value={memberUserId}
                    onChange={(e) => setMemberUserId(e.target.value)}
                    required
                    className="flex-1 min-w-[180px] text-xs p-2 border border-gray-200 rounded-lg"
                  />
                  <select
                    value={memberRole}
                    onChange={(e) =>
                      setMemberRole(e.target.value as "admin" | "recruiter" | "member")
                    }
                    className="text-xs p-2 border border-gray-200 rounded-lg bg-white"
                  >
                    <option value="member">member</option>
                    <option value="recruiter">recruiter</option>
                    <option value="admin">admin</option>
                  </select>
                  <button
                    type="submit"
                    className="px-3 py-2 bg-indigo-600 text-white rounded-lg text-xs font-semibold"
                  >
                    Assign Role
                  </button>
                </form>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {canAdminSelected && otherOrgs.length > 0 && (
                <form onSubmit={handleSendPartnership} className="bg-white border border-gray-200 p-4 rounded-lg space-y-2.5">
                  <h4 className="text-xs font-bold text-gray-900">Send B2B Proposal</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <select
                      value={targetOrgId}
                      onChange={(e) => setTargetOrgId(e.target.value)}
                      required
                      className="text-xs p-2 border border-gray-200 rounded-lg bg-white"
                    >
                      <option value="">Select Target Organization...</option>
                      {otherOrgs.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={proposalType}
                      onChange={(e) => setProposalType(e.target.value as PartnershipType)}
                      className="text-xs p-2 border border-gray-200 rounded-lg bg-white"
                    >
                      <option value="partnership">Partnership</option>
                      <option value="vendor">Vendor</option>
                      <option value="referral">Referral</option>
                      <option value="joint_venture">Joint Venture</option>
                    </select>
                  </div>
                  <textarea
                    placeholder="Describe the proposed collaboration... (min 10 chars)"
                    value={proposalMsg}
                    onChange={(e) => setProposalMsg(e.target.value)}
                    required
                    minLength={10}
                    rows={2}
                    className="w-full text-xs p-2 border border-gray-200 rounded-lg"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-semibold flex items-center gap-1"
                  >
                    <Handshake size={13} /> Send Proposal
                  </button>
                </form>
              )}

              {partnerships.length === 0 ? (
                <p className="text-xs text-gray-400 text-center py-4">No partnership proposals yet.</p>
              ) : (
                <div className="space-y-2">
                  {partnerships.map((p) => (
                    <div
                      key={p.id}
                      className="bg-white border border-gray-200 rounded-lg p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div>
                        <p className="text-xs font-bold text-gray-900">
                          {p.direction === "incoming"
                            ? `From ${p.requesterOrgName}`
                            : `To ${p.targetOrgName}`}{" "}
                          <span className="text-[10px] font-semibold uppercase text-indigo-600 ml-1">
                            {p.proposalType.replace("_", " ")}
                          </span>
                        </p>
                        <p className="text-xs text-gray-600 mt-0.5">{p.message}</p>
                      </div>
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        {p.direction === "incoming" && p.status === "pending" && canAdminSelected ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleRespondPartnership(p.id, "accepted")}
                              className="px-2.5 py-1 rounded bg-emerald-600 text-white text-[11px] font-semibold flex items-center gap-1"
                            >
                              <Check size={12} /> Accept
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRespondPartnership(p.id, "rejected")}
                              className="px-2.5 py-1 rounded border border-gray-200 text-gray-600 text-[11px] font-semibold"
                            >
                              Decline
                            </button>
                          </>
                        ) : (
                          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-gray-100 text-gray-700">
                            {p.status}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <div className="relative">
        <Search className="absolute left-3 top-2.5 text-gray-400" size={16} />
        <input
          type="text"
          placeholder="Search organizations by name, industry, or products/services..."
          className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-xs focus:ring-2 focus:ring-indigo-500"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      {error && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-3.5 text-xs text-amber-900 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-12 text-xs text-gray-500 gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          Loading organizations...
        </div>
      ) : orgs.length === 0 ? (
        <div className="text-center py-12 text-gray-400 border border-dashed border-gray-200 rounded-xl">
          <p className="text-sm font-semibold text-gray-600">No organizations registered yet</p>
          <p className="text-xs mt-1">Create the first company page to unlock team workspaces and B2B partnerships.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {orgs.map((org) => (
            <div
              key={org.id}
              className="border border-gray-100 rounded-xl p-5 hover:border-indigo-200 transition-all flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex justify-between items-start gap-2">
                  <div>
                    <h3 className="font-bold text-gray-900 text-sm">{org.name}</h3>
                    <p className="text-[11px] text-indigo-600 font-medium">
                      {[org.industry, org.sizeBand ? `${org.sizeBand} staff` : null]
                        .filter(Boolean)
                        .join(" · ") || "Organization"}
                    </p>
                  </div>
                  {org.viewerRole && (
                    <span className="text-[10px] font-bold uppercase bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded">
                      {org.viewerRole}
                    </span>
                  )}
                </div>

                {org.description && (
                  <p className="text-xs text-gray-600 mt-2 line-clamp-3">{org.description}</p>
                )}

                <div className="flex flex-wrap gap-3 text-[11px] text-gray-500 mt-3">
                  {org.location && (
                    <span className="flex items-center gap-1">
                      <MapPin size={12} /> {org.location}
                    </span>
                  )}
                  <span className="flex items-center gap-1">
                    <Users size={12} /> {org.memberCount} members
                  </span>
                  {org.website && (
                    <a
                      href={org.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-indigo-600 hover:underline flex items-center gap-0.5"
                    >
                      Website <ExternalLink size={11} />
                    </a>
                  )}
                </div>

                {org.productsServices.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-2.5">
                    {org.productsServices.slice(0, 6).map((p) => (
                      <span
                        key={p}
                        className="bg-gray-100 text-gray-700 text-[10px] px-2 py-0.5 rounded-full"
                      >
                        {p}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {org.viewerRole && (
                <button
                  type="button"
                  onClick={() => loadWorkspace(org)}
                  className="w-full py-2 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <BarChart3 size={14} /> Open Workspace &amp; Analytics
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
