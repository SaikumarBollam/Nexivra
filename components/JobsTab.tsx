"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Briefcase,
  Check,
  DollarSign,
  Loader2,
  Plus,
  Search,
  Send,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { useCurrentSession } from "@/components/auth/AuthProvider";
import ProfilePhoto from "@/components/shared/ProfilePhoto";
import type { ApplicationStatus, JobApplicationDTO, JobDTO } from "@/types/domain";

const EMPLOYMENT_TYPES = [
  "Full-time",
  "Part-time",
  "Contract",
  "Internship",
  "Remote",
] as const;

const ATS_STATUSES: ApplicationStatus[] = [
  "submitted",
  "reviewing",
  "interview",
  "offered",
  "rejected",
];

export default function JobsTab() {
  const { isSignedIn } = useCurrentSession();
  const [jobs, setJobs] = useState<JobDTO[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedType, setSelectedType] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Create job form state
  const [newTitle, setNewTitle] = useState("");
  const [newCompany, setNewCompany] = useState("");
  const [newLocation, setNewLocation] = useState("");
  const [newSalary, setNewSalary] = useState("");
  const [newType, setNewType] = useState<string>("Full-time");
  const [newDesc, setNewDesc] = useState("");
  const [newReqs, setNewReqs] = useState("");

  // Apply modal state
  const [applyTarget, setApplyTarget] = useState<JobDTO | null>(null);
  const [resumeUrl, setResumeUrl] = useState("");
  const [coverNote, setCoverNote] = useState("");
  const [applying, setApplying] = useState(false);

  // Employer ATS drawer state
  const [atsJobId, setAtsJobId] = useState<string | null>(null);
  const [applications, setApplications] = useState<JobApplicationDTO[]>([]);
  const [loadingApps, setLoadingApps] = useState(false);

  const fetchJobs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (searchTerm.trim()) params.set("q", searchTerm.trim());
      if (selectedType !== "all") params.set("type", selectedType);

      const res = await fetch(`/api/jobs?${params.toString()}`, { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error?.message || "Unable to load jobs.");
        setJobs([]);
        return;
      }
      setJobs(Array.isArray(data?.jobs) ? data.jobs : []);
    } catch {
      setError("Network error while loading jobs.");
    } finally {
      setLoading(false);
    }
  }, [searchTerm, selectedType]);

  useEffect(() => {
    const timer = setTimeout(fetchJobs, 200);
    return () => clearTimeout(timer);
  }, [fetchJobs]);

  const handleAddJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      toast.error("Please sign in to post a job.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle.trim(),
          company: newCompany.trim(),
          location: newLocation.trim(),
          salaryRange: newSalary.trim() || undefined,
          employmentType: newType,
          description: newDesc.trim(),
          requirements: newReqs
            .split(",")
            .map((r) => r.trim())
            .filter(Boolean),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(data?.error?.message || "Failed to publish job.");
        return;
      }
      setJobs((prev) => [data as JobDTO, ...prev]);
      toast.success("Job listing published.");
      setNewTitle("");
      setNewCompany("");
      setNewLocation("");
      setNewSalary("");
      setNewType("Full-time");
      setNewDesc("");
      setNewReqs("");
      setShowAddForm(false);
    } catch {
      toast.error("Network error while publishing job.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleApplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applyTarget || !isSignedIn) return;
    setApplying(true);
    try {
      const res = await fetch(
        `/api/jobs/${encodeURIComponent(applyTarget.id)}/applications`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            resumeUrl: resumeUrl.trim() || undefined,
            coverNote: coverNote.trim() || undefined,
          }),
        }
      );
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(data?.error?.message || "Failed to submit application.");
        return;
      }
      setJobs((prev) =>
        prev.map((j) =>
          j.id === applyTarget.id
            ? { ...j, hasApplied: true, applicantCount: j.applicantCount + 1 }
            : j
        )
      );
      toast.success(`Application submitted for ${applyTarget.title}.`);
      setApplyTarget(null);
      setResumeUrl("");
      setCoverNote("");
    } catch {
      toast.error("Network error while submitting application.");
    } finally {
      setApplying(false);
    }
  };

  const openApplicants = async (jobId: string) => {
    if (atsJobId === jobId) {
      setAtsJobId(null);
      setApplications([]);
      return;
    }
    setAtsJobId(jobId);
    setLoadingApps(true);
    try {
      const res = await fetch(`/api/jobs/${encodeURIComponent(jobId)}/applications`, {
        cache: "no-store",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(data?.error?.message || "Could not load applicants.");
        return;
      }
      setApplications(Array.isArray(data?.applications) ? data.applications : []);
    } catch {
      toast.error("Network error while loading applicants.");
    } finally {
      setLoadingApps(false);
    }
  };

  const handleStatusChange = async (
    jobId: string,
    applicationId: string,
    status: ApplicationStatus
  ) => {
    try {
      const res = await fetch(
        `/api/jobs/${encodeURIComponent(jobId)}/applications/${encodeURIComponent(applicationId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        }
      );
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(data?.error?.message || "Failed to update status.");
        return;
      }
      setApplications((prev) =>
        prev.map((a) => (a.id === applicationId ? { ...a, status } : a))
      );
      toast.success(`Candidate moved to ${status}.`);
    } catch {
      toast.error("Network error while updating candidate status.");
    }
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-3 border-b border-gray-100 pb-4">
        <div>
          <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <Briefcase className="text-indigo-600" size={24} />
            Jobs &amp; Recruitment Portal
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            Browse opportunities, submit applications, and manage candidates with built-in ATS tracking.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (!isSignedIn) {
              toast.error("Please sign in to post a job.");
              return;
            }
            setShowAddForm((open) => !open);
          }}
          className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold px-4 py-2 rounded-lg flex items-center gap-1.5 shadow-sm"
        >
          <Plus size={16} />
          Post a Job
        </button>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleAddJob}
          className="bg-indigo-50/40 border border-indigo-100 rounded-xl p-5 space-y-4"
        >
          <h3 className="font-bold text-sm text-indigo-900">Publish New Job Listing</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input
              type="text"
              placeholder="Job Title *"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              required
              minLength={2}
              maxLength={120}
              className="text-xs p-2.5 border border-gray-200 rounded-lg bg-white"
            />
            <input
              type="text"
              placeholder="Company Name *"
              value={newCompany}
              onChange={(e) => setNewCompany(e.target.value)}
              required
              minLength={2}
              maxLength={120}
              className="text-xs p-2.5 border border-gray-200 rounded-lg bg-white"
            />
            <input
              type="text"
              placeholder="Location *"
              value={newLocation}
              onChange={(e) => setNewLocation(e.target.value)}
              required
              minLength={2}
              maxLength={120}
              className="text-xs p-2.5 border border-gray-200 rounded-lg bg-white"
            />
            <input
              type="text"
              placeholder="Salary Range (Optional)"
              value={newSalary}
              onChange={(e) => setNewSalary(e.target.value)}
              maxLength={120}
              className="text-xs p-2.5 border border-gray-200 rounded-lg bg-white"
            />
            <select
              value={newType}
              onChange={(e) => setNewType(e.target.value)}
              className="text-xs p-2.5 border border-gray-200 rounded-lg bg-white"
            >
              {EMPLOYMENT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Requirements (comma separated)"
              value={newReqs}
              onChange={(e) => setNewReqs(e.target.value)}
              className="text-xs p-2.5 border border-gray-200 rounded-lg bg-white"
            />
          </div>
          <textarea
            placeholder="Job description, scope, and responsibilities * (min 10 chars)"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            required
            minLength={10}
            maxLength={5000}
            rows={4}
            className="w-full text-xs p-2.5 border border-gray-200 rounded-lg bg-white"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 border border-gray-200 text-gray-600 rounded-lg text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-xs font-semibold flex items-center gap-1 disabled:opacity-50"
            >
              {submitting ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
              Publish Listing
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 text-gray-400" size={16} />
          <input
            type="text"
            placeholder="Search jobs by title, company, location, or description..."
            className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-xs focus:ring-2 focus:ring-indigo-500"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <select
          className="border border-gray-200 rounded-lg px-3 py-2 text-xs bg-white"
          value={selectedType}
          onChange={(e) => setSelectedType(e.target.value)}
        >
          <option value="all">Job Type (All)</option>
          {EMPLOYMENT_TYPES.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>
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
          Loading jobs...
        </div>
      ) : jobs.length === 0 ? (
        <div className="text-center py-12 text-gray-400 border border-dashed border-gray-200 rounded-xl">
          <p className="text-sm font-semibold text-gray-600">No open positions found</p>
          <p className="text-xs mt-1">Post the first opportunity for the Nexivra community.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {jobs.map((job) => (
            <div
              key={job.id}
              className="border border-gray-100 rounded-xl p-5 hover:border-indigo-200 transition-all bg-white space-y-4"
            >
              <div className="flex flex-col md:flex-row justify-between gap-3 border-b border-gray-50 pb-3">
                <div>
                  <span className="bg-indigo-50 text-indigo-700 text-[10px] font-bold uppercase px-2 py-0.5 rounded">
                    {job.employmentType}
                  </span>
                  <h3 className="font-bold text-gray-900 text-base mt-1">{job.title}</h3>
                  <p className="text-xs text-gray-600 font-medium">
                    {job.company} — {job.location}
                  </p>
                </div>
                <div className="md:text-right">
                  {job.salaryRange && (
                    <p className="text-sm font-semibold text-emerald-600 flex items-center gap-0.5 md:justify-end">
                      <DollarSign size={14} />
                      {job.salaryRange}
                    </p>
                  )}
                  <p className="text-[11px] text-gray-400 mt-0.5">
                    {job.applicantCount} {job.applicantCount === 1 ? "applicant" : "applicants"}
                    {job.posterName ? ` · Posted by ${job.posterName}` : ""}
                  </p>
                </div>
              </div>

              <p className="text-xs text-gray-600 leading-relaxed whitespace-pre-wrap">
                {job.description}
              </p>

              {job.requirements.length > 0 && (
                <ul className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                  {job.requirements.map((req, idx) => (
                    <li key={`${job.id}-req-${idx}`} className="text-xs text-gray-500 flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full flex-shrink-0" />
                      {req}
                    </li>
                  ))}
                </ul>
              )}

              <div className="flex flex-wrap gap-2 justify-end">
                {job.isOwner && (
                  <button
                    type="button"
                    onClick={() => openApplicants(job.id)}
                    className="text-xs font-semibold px-4 py-2 rounded-lg border border-indigo-200 text-indigo-700 hover:bg-indigo-50 flex items-center gap-1.5"
                  >
                    <Users size={14} />
                    {atsJobId === job.id ? "Hide Applicants" : `Manage Applicants (${job.applicantCount})`}
                  </button>
                )}

                <button
                  type="button"
                  disabled={job.hasApplied}
                  onClick={() => {
                    if (!isSignedIn) {
                      toast.error("Please sign in to apply.");
                      return;
                    }
                    setApplyTarget(job);
                  }}
                  className={`text-xs font-semibold px-5 py-2 rounded-lg flex items-center gap-1 ${
                    job.hasApplied
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-not-allowed"
                      : "bg-indigo-600 hover:bg-indigo-700 text-white"
                  }`}
                >
                  {job.hasApplied ? (
                    <>
                      <Check size={14} /> Applied
                    </>
                  ) : (
                    "Apply Now"
                  )}
                </button>
              </div>

              {atsJobId === job.id && (
                <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-3">
                  <h4 className="text-xs font-bold text-gray-900">
                    Candidate Pipeline (ATS)
                  </h4>
                  {loadingApps ? (
                    <Loader2 className="w-4 h-4 animate-spin text-gray-400" />
                  ) : applications.length === 0 ? (
                    <p className="text-xs text-gray-400">No applications received yet.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {applications.map((app) => (
                        <div
                          key={app.id}
                          className="bg-white border border-gray-200 rounded-lg p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <ProfilePhoto src={app.applicantPhoto} className="w-9 h-9" />
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-gray-900">{app.applicantName}</p>
                              {app.applicantHeadline && (
                                <p className="text-[11px] text-gray-500">{app.applicantHeadline}</p>
                              )}
                              {app.coverNote && (
                                <p className="text-[11px] text-gray-600 mt-1">{app.coverNote}</p>
                              )}
                              {app.resumeUrl && (
                                <a
                                  href={app.resumeUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[11px] text-indigo-600 hover:underline font-semibold inline-block mt-1"
                                >
                                  View Resume ↗
                                </a>
                              )}
                            </div>
                          </div>

                          <select
                            aria-label={`Status for ${app.applicantName}`}
                            value={app.status}
                            onChange={(e) =>
                              handleStatusChange(
                                job.id,
                                app.id,
                                e.target.value as ApplicationStatus
                              )
                            }
                            className="border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs bg-white font-semibold"
                          >
                            {ATS_STATUSES.map((status) => (
                              <option key={status} value={status}>
                                {status}
                              </option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {applyTarget && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl border border-gray-100 max-w-md w-full p-6 space-y-4">
            <div className="flex justify-between items-start">
              <div>
                <h3 className="font-bold text-gray-900 text-base">Apply to {applyTarget.title}</h3>
                <p className="text-xs text-gray-500">{applyTarget.company}</p>
              </div>
              <button
                type="button"
                onClick={() => setApplyTarget(null)}
                className="text-gray-400 hover:text-gray-700"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleApplySubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">
                  Resume / Portfolio URL (optional)
                </label>
                <input
                  type="url"
                  placeholder="https://..."
                  value={resumeUrl}
                  onChange={(e) => setResumeUrl(e.target.value)}
                  className="w-full text-xs p-2.5 border border-gray-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">
                  Cover Note (optional)
                </label>
                <textarea
                  rows={4}
                  maxLength={2000}
                  placeholder="Briefly share why you're a great fit..."
                  value={coverNote}
                  onChange={(e) => setCoverNote(e.target.value)}
                  className="w-full text-xs p-2.5 border border-gray-200 rounded-lg"
                />
              </div>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setApplyTarget(null)}
                  className="flex-1 py-2 border border-gray-200 rounded-lg text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={applying}
                  className="flex-1 py-2 bg-indigo-600 text-white rounded-lg text-xs font-bold disabled:opacity-50"
                >
                  {applying ? "Submitting..." : "Submit Application"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
