"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Brain,
  History,
  Loader2,
  Plus,
  Rocket,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import ReactTimeago from "react-timeago";
import { useCurrentSession } from "@/components/auth/AuthProvider";
import type { StartupDTO, StartupPitchReviewDTO } from "@/types/domain";

const STAGES = [
  "Idea",
  "Pre-seed",
  "Seed",
  "Series A",
  "Series B+",
  "Bootstrapped",
] as const;

export default function StartupTab() {
  const { isSignedIn } = useCurrentSession();

  // AI pitch form
  const [pitchTitle, setPitchTitle] = useState("");
  const [pitchElevator, setPitchElevator] = useState("");
  const [pitchMarket, setPitchMarket] = useState("");
  const [pitchModel, setPitchModel] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [reviewResult, setReviewResult] = useState<{
    review: string;
    model?: string;
    disclaimer?: string;
  } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Live startups directory
  const [startups, setStartups] = useState<StartupDTO[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loadingStartups, setLoadingStartups] = useState(true);
  const [startupsError, setStartupsError] = useState<string | null>(null);
  const [showAddStartup, setShowAddStartup] = useState(false);
  const [sName, setSName] = useState("");
  const [sCategory, setSCategory] = useState("");
  const [sStage, setSStage] = useState<string>("Idea");
  const [sFunding, setSFunding] = useState("");
  const [sSummary, setSSummary] = useState("");
  const [creatingStartup, setCreatingStartup] = useState(false);

  // Saved pitch audits
  const [savedReviews, setSavedReviews] = useState<StartupPitchReviewDTO[]>([]);

  const fetchStartups = useCallback(async () => {
    setLoadingStartups(true);
    setStartupsError(null);
    try {
      const params = new URLSearchParams();
      if (searchTerm.trim()) params.set("q", searchTerm.trim());
      const res = await fetch(`/api/startups?${params.toString()}`, { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setStartupsError(data?.error?.message || "Unable to load startups.");
        setStartups([]);
        return;
      }
      setStartups(Array.isArray(data?.startups) ? data.startups : []);
    } catch {
      setStartupsError("Network error while loading startups.");
    } finally {
      setLoadingStartups(false);
    }
  }, [searchTerm]);

  const fetchSavedReviews = useCallback(async () => {
    if (!isSignedIn) {
      setSavedReviews([]);
      return;
    }
    try {
      const res = await fetch("/api/startups/reviews", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setSavedReviews(Array.isArray(data?.reviews) ? data.reviews : []);
    } catch {
      // Non-blocking
    }
  }, [isSignedIn]);

  useEffect(() => {
    const timer = setTimeout(fetchStartups, 200);
    return () => clearTimeout(timer);
  }, [fetchStartups]);

  useEffect(() => {
    fetchSavedReviews();
  }, [fetchSavedReviews]);

  const handlePitchReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setReviewResult(null);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/gemini/startup-review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: pitchTitle.trim(),
          elevator: pitchElevator.trim(),
          market: pitchMarket.trim(),
          model: pitchModel.trim() || undefined,
        }),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        const message =
          response.status === 401
            ? "Please sign in to submit a startup pitch for AI review."
            : response.status === 429
              ? "Rate limit reached. Please try again later."
              : response.status === 503
                ? data?.error?.message ||
                  "AI Pitch Review is unavailable because GEMINI_API_KEY is not configured."
                : data?.error?.message || "Failed to analyze pitch.";
        setErrorMessage(message);
        toast.error(message);
        return;
      }

      setReviewResult({
        review: data.review,
        model: data.model,
        disclaimer: data.disclaimer,
      });
      toast.success("Startup pitch analysis completed & saved.");
      fetchSavedReviews();
    } catch {
      const message = "Network error while contacting the AI pitch review service.";
      setErrorMessage(message);
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateStartup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      toast.error("Please sign in to list your startup.");
      return;
    }
    setCreatingStartup(true);
    try {
      const res = await fetch("/api/startups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: sName.trim(),
          category: sCategory.trim(),
          stage: sStage,
          fundingSummary: sFunding.trim() || undefined,
          summary: sSummary.trim(),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(data?.error?.message || "Failed to list startup.");
        return;
      }
      setStartups((prev) => [data as StartupDTO, ...prev]);
      toast.success(`"${sName}" listed in StartupVarsity.`);
      setSName("");
      setSCategory("");
      setSStage("Idea");
      setSFunding("");
      setSSummary("");
      setShowAddStartup(false);
    } catch {
      toast.error("Network error while listing startup.");
    } finally {
      setCreatingStartup(false);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm space-y-8">
      <div className="border-b border-gray-100 pb-4 flex flex-wrap justify-between items-center gap-3">
        <div>
          <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <Rocket className="text-indigo-600" size={24} />
            StartupVarsity
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            Live startup directory, AI pitch validation, and saved founder audit history.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (!isSignedIn) {
              toast.error("Please sign in to list your startup.");
              return;
            }
            setShowAddStartup((v) => !v);
          }}
          className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold px-4 py-2 rounded-lg flex items-center gap-1.5 shadow-sm"
        >
          <Plus size={15} /> List Your Startup
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 border border-indigo-100 bg-indigo-50/20 rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-1.5">
            <Brain className="text-indigo-600" size={18} />
            <h3 className="font-bold text-sm text-indigo-900">Get AI Pitch Feedback</h3>
          </div>
          <p className="text-xs text-gray-600">
            AI reviews distinguish hypotheses from verified market evidence and save to your account when Neon Postgres is connected.
          </p>

          <form onSubmit={handlePitchReview} className="space-y-3">
            <input
              type="text"
              placeholder="Startup / Idea Name *"
              className="w-full text-xs p-2.5 border border-gray-200 rounded-lg bg-white"
              value={pitchTitle}
              onChange={(e) => setPitchTitle(e.target.value)}
              minLength={2}
              maxLength={120}
              required
            />
            <textarea
              placeholder="Elevator pitch: customer pain point, solution, and why now * (min 10 chars)"
              className="w-full text-xs p-2.5 border border-gray-200 rounded-lg h-20 bg-white"
              value={pitchElevator}
              onChange={(e) => setPitchElevator(e.target.value)}
              minLength={10}
              maxLength={2000}
              required
            />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="Target Market *"
                className="w-full text-xs p-2.5 border border-gray-200 rounded-lg bg-white"
                value={pitchMarket}
                onChange={(e) => setPitchMarket(e.target.value)}
                minLength={2}
                maxLength={500}
                required
              />
              <input
                type="text"
                placeholder="Business Model (Optional)"
                className="w-full text-xs p-2.5 border border-gray-200 rounded-lg bg-white"
                value={pitchModel}
                onChange={(e) => setPitchModel(e.target.value)}
                maxLength={500}
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Analyzing Pitch...
                </>
              ) : (
                <>
                  <Sparkles size={14} /> Analyze Pitch with AI
                </>
              )}
            </button>
          </form>

          {errorMessage && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-3.5 text-xs text-red-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {reviewResult && (
            <div className="border border-indigo-200 bg-white rounded-xl p-4 shadow-sm">
              <h4 className="font-bold text-xs text-indigo-900 flex items-center justify-between border-b border-indigo-50 pb-2 mb-3">
                <span className="flex items-center gap-1.5">
                  <Brain size={15} className="text-indigo-600" />
                  Nexivra Venture Analyst Output
                </span>
                {reviewResult.model && (
                  <span className="text-[10px] text-gray-400 font-normal">
                    {reviewResult.model}
                  </span>
                )}
              </h4>
              <div className="text-xs text-gray-700 leading-relaxed whitespace-pre-wrap">
                {reviewResult.review}
              </div>
              {reviewResult.disclaimer && (
                <p className="text-[10px] text-amber-700 bg-amber-50 border border-amber-100 rounded-md px-2.5 py-1.5 mt-3">
                  {reviewResult.disclaimer}
                </p>
              )}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="border border-emerald-100 rounded-xl p-4 bg-emerald-50/20">
            <h3 className="font-bold text-xs text-emerald-900 mb-1 flex items-center gap-1.5">
              <ShieldCheck size={16} className="text-emerald-600" /> Privacy &amp; Validation
            </h3>
            <p className="text-[11px] text-gray-600 leading-relaxed">
              Gemini calls use <code className="font-mono text-[10px]">store: false</code>. Never treat AI feedback as verified market research — validate directly with prospective customers.
            </p>
          </div>

          <div className="border border-gray-100 rounded-xl p-4 bg-gray-50/50 space-y-2.5">
            <h3 className="font-bold text-xs text-gray-900 flex items-center gap-1.5">
              <History size={15} className="text-indigo-600" />
              Your Saved Pitch Audits ({savedReviews.length})
            </h3>
            {savedReviews.length === 0 ? (
              <p className="text-[11px] text-gray-400">
                {isSignedIn
                  ? "No saved pitch reviews yet."
                  : "Sign in to view your saved pitch audit history."}
              </p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {savedReviews.map((rev) => (
                  <button
                    key={rev.id}
                    type="button"
                    onClick={() =>
                      setReviewResult({
                        review: rev.aiReview,
                        model: `${rev.model} · ${rev.promptVersion}`,
                      })
                    }
                    className="w-full text-left bg-white border border-gray-200 rounded-lg p-2.5 hover:border-indigo-200 transition-colors"
                  >
                    <p className="text-xs font-bold text-gray-900 truncate">{rev.title}</p>
                    <p className="text-[10px] text-gray-400 mt-0.5">
                      <ReactTimeago date={new Date(rev.createdAt)} />
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {showAddStartup && (
        <form
          onSubmit={handleCreateStartup}
          className="bg-indigo-50/40 border border-indigo-100 rounded-xl p-5 space-y-3"
        >
          <h3 className="text-sm font-bold text-indigo-900">List Your Startup</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="Startup Name *"
              value={sName}
              onChange={(e) => setSName(e.target.value)}
              required
              minLength={2}
              className="text-xs p-2.5 border border-gray-200 rounded-lg bg-white"
            />
            <input
              type="text"
              placeholder="Category (e.g. FinTech, EdTech) *"
              value={sCategory}
              onChange={(e) => setSCategory(e.target.value)}
              required
              minLength={2}
              className="text-xs p-2.5 border border-gray-200 rounded-lg bg-white"
            />
            <select
              value={sStage}
              onChange={(e) => setSStage(e.target.value)}
              className="text-xs p-2.5 border border-gray-200 rounded-lg bg-white"
            >
              {STAGES.map((stage) => (
                <option key={stage} value={stage}>
                  {stage}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Funding Summary (Optional, e.g. Bootstrapped)"
              value={sFunding}
              onChange={(e) => setSFunding(e.target.value)}
              className="text-xs p-2.5 border border-gray-200 rounded-lg bg-white"
            />
          </div>
          <textarea
            placeholder="Describe the problem you solve and current traction * (min 10 chars)"
            value={sSummary}
            onChange={(e) => setSSummary(e.target.value)}
            required
            minLength={10}
            rows={3}
            className="w-full text-xs p-2.5 border border-gray-200 rounded-lg bg-white"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddStartup(false)}
              className="px-3 py-1.5 border border-gray-200 rounded-lg text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creatingStartup}
              className="px-4 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-semibold disabled:opacity-50"
            >
              {creatingStartup ? "Publishing..." : "Publish Startup"}
            </button>
          </div>
        </form>
      )}

      <div className="border-t border-gray-100 pt-6 space-y-4">
        <div className="flex flex-wrap justify-between items-center gap-3">
          <h3 className="font-bold text-sm text-gray-900 flex items-center gap-1.5">
            <Rocket size={16} className="text-indigo-600" />
            Community Startups Directory
          </h3>
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-2 text-gray-400" size={14} />
            <input
              type="text"
              placeholder="Filter startups..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 border border-gray-200 rounded-lg text-xs"
            />
          </div>
        </div>

        {startupsError && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3.5 text-xs text-amber-900 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
            <span>{startupsError}</span>
          </div>
        )}

        {loadingStartups ? (
          <div className="flex justify-center py-8">
            <Loader2 className="w-4 h-4 animate-spin text-gray-400" />
          </div>
        ) : startups.length === 0 ? (
          <div className="text-center py-10 text-gray-400 border border-dashed border-gray-200 rounded-xl">
            <p className="text-sm font-semibold text-gray-600">No startups listed yet</p>
            <p className="text-xs mt-1">Click &ldquo;List Your Startup&rdquo; to showcase your venture.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {startups.map((s) => (
              <div
                key={s.id}
                className="border border-gray-100 rounded-xl p-4 bg-white flex flex-col justify-between hover:shadow-sm transition-all"
              >
                <div>
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white font-extrabold flex items-center justify-center text-sm">
                        {s.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <h4 className="font-bold text-gray-900 text-xs leading-none">{s.name}</h4>
                        <p className="text-[10px] text-gray-400 mt-0.5">{s.category}</p>
                      </div>
                    </div>
                    <span className="bg-emerald-50 text-emerald-800 text-[9px] font-bold px-1.5 py-0.5 rounded">
                      {s.stage}
                    </span>
                  </div>
                  <p className="text-xs text-gray-600 mt-2 line-clamp-3 leading-relaxed">
                    {s.summary}
                  </p>
                </div>

                <div className="border-t border-gray-50 pt-3 mt-4 flex justify-between items-center text-[10px]">
                  <p className="text-gray-400 truncate">
                    Founder: <span className="font-bold text-gray-600">{s.founderName}</span>
                  </p>
                  {s.fundingSummary && (
                    <p className="font-semibold text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded">
                      {s.fundingSummary}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
