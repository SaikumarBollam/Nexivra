"use client";

import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Download,
  Loader2,
  Save,
  ShieldAlert,
  Trash2,
  UserCircle,
} from "lucide-react";
import { toast } from "sonner";
import { useCurrentSession } from "@/components/auth/AuthProvider";
import ProfilePhoto from "@/components/shared/ProfilePhoto";
import { Button } from "@/components/ui/button";
import type { ProfileVisibility, SubscriptionDTO, UserProfile } from "@/types/domain";

export default function ProfileTab() {
  const { isSignedIn, isConfigured, isLoaded } = useCurrentSession();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [headline, setHeadline] = useState("");
  const [company, setCompany] = useState("");
  const [location, setLocation] = useState("");
  const [degree, setDegree] = useState("");
  const [graduationYear, setGraduationYear] = useState("");
  const [bio, setBio] = useState("");
  const [skillsText, setSkillsText] = useState("");
  const [visibility, setVisibility] = useState<ProfileVisibility>("public");

  const [subscription, setSubscription] = useState<SubscriptionDTO | null>(null);
  const [usageToday, setUsageToday] = useState(0);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    let active = true;
    const loadBilling = async () => {
      try {
        const res = await fetch("/api/billing/subscription", { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        if (!active) return;
        setSubscription(data.subscription || null);
        setUsageToday(Number(data.usageToday ?? 0));
      } catch {
        // Non-blocking
      }
    };
    loadBilling();
    return () => {
      active = false;
    };
  }, [isLoaded, isSignedIn]);

  const handleDeleteAccountData = async () => {
    if (deleteConfirm !== "DELETE MY ACCOUNT") {
      toast.error('Please type "DELETE MY ACCOUNT" to confirm.');
      return;
    }
    setDeleting(true);
    try {
      const res = await fetch("/api/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation: deleteConfirm }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(data?.error?.message || "Failed to delete account data.");
        return;
      }
      setDeleteConfirm("");
      toast.success("Your Nexivra application data has been deleted.");
    } catch {
      toast.error("Network error while deleting account data.");
    } finally {
      setDeleting(false);
    }
  };

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    let active = true;
    const loadProfile = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/profile", { cache: "no-store" });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          if (active) setError(data?.error?.message || "Unable to load profile.");
          return;
        }
        if (!active || !data) return;
        setProfile(data);
        setHeadline(data.headline || "");
        setCompany(data.company || "");
        setLocation(data.location || "");
        setDegree(data.degree || "");
        setGraduationYear(data.graduationYear ? String(data.graduationYear) : "");
        setBio(data.bio || "");
        setSkillsText(Array.isArray(data.skills) ? data.skills.join(", ") : "");
        setVisibility(data.visibility || "public");
      } catch {
        if (active) setError("Network error while loading profile.");
      } finally {
        if (active) setLoading(false);
      }
    };
    loadProfile();
    return () => {
      active = false;
    };
  }, [isLoaded, isSignedIn]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const parsedYear = graduationYear.trim() ? Number(graduationYear.trim()) : null;
    if (
      parsedYear !== null &&
      (!Number.isInteger(parsedYear) || parsedYear < 1950 || parsedYear > 2035)
    ) {
      setError("Graduation year must be between 1950 and 2035.");
      setSaving(false);
      return;
    }

    const skills = skillsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 20);

    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          headline,
          company,
          location,
          degree,
          graduationYear: parsedYear,
          bio,
          skills,
          visibility,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const msg = data?.error?.message || "Failed to save profile.";
        setError(msg);
        toast.error(msg);
        return;
      }
      setProfile(data);
      toast.success("Profile saved successfully.");
    } catch {
      const msg = "Network error while saving profile.";
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  if (!isConfigured || !isSignedIn) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-8 text-center shadow-sm">
        <UserCircle className="w-10 h-10 text-gray-300 mx-auto mb-2" />
        <h2 className="text-base font-bold text-gray-900">Your Professional Profile</h2>
        <p className="text-xs text-gray-500 mt-1 max-w-md mx-auto">
          {!isConfigured
            ? "Configure Clerk keys and DATABASE_URL to manage your profile and directory visibility."
            : "Sign in to edit your headline, skills, education, bio, and visibility settings."}
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-100 pb-4">
        <div className="flex items-center gap-3">
          <ProfilePhoto
            src={profile?.profilePhoto || "/default-avator.png"}
            className="w-14 h-14"
          />
          <div>
            <h2 className="text-xl font-bold text-gray-900">
              {profile ? `${profile.firstName} ${profile.lastName}` : "Your Profile"}
            </h2>
            <p className="text-xs text-gray-500">
              {profile?.headline || "Add a professional headline to stand out in the directory."}
            </p>
          </div>
        </div>

        {profile && (
          <div className="w-full sm:w-52">
            <div className="flex justify-between text-[11px] font-semibold text-gray-600 mb-1">
              <span className="flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                Completeness
              </span>
              <span className="text-indigo-600">{profile.profileCompleteness ?? 0}%</span>
            </div>
            <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-indigo-600 rounded-full transition-all"
                style={{ width: `${profile.profileCompleteness ?? 0}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-xs text-red-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-12 text-xs text-gray-500 gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          Loading profile...
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Headline</label>
              <input
                type="text"
                placeholder="e.g. Senior Backend Engineer · Distributed Systems"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                maxLength={200}
                className="w-full text-xs p-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Company</label>
              <input
                type="text"
                placeholder="e.g. Stripe"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                maxLength={160}
                className="w-full text-xs p-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Location</label>
              <input
                type="text"
                placeholder="e.g. Bengaluru, India"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                maxLength={160}
                className="w-full text-xs p-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Degree / Program</label>
              <input
                type="text"
                placeholder="e.g. B.Tech Computer Science"
                value={degree}
                onChange={(e) => setDegree(e.target.value)}
                maxLength={160}
                className="w-full text-xs p-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Graduation Year</label>
              <input
                type="number"
                min={1950}
                max={2035}
                placeholder="e.g. 2022"
                value={graduationYear}
                onChange={(e) => setGraduationYear(e.target.value)}
                className="w-full text-xs p-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">
                Directory Visibility
              </label>
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as ProfileVisibility)}
                className="w-full text-xs p-2.5 border border-gray-200 rounded-lg bg-white focus:ring-2 focus:ring-indigo-500"
              >
                <option value="public">Public (visible in directory)</option>
                <option value="network">Network (members only)</option>
                <option value="private">Private (hidden from directory)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">
              Skills (comma separated, up to 20)
            </label>
            <input
              type="text"
              placeholder="e.g. TypeScript, PostgreSQL, Product Strategy, AI/ML"
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              className="w-full text-xs p-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">About / Bio</label>
            <textarea
              rows={4}
              maxLength={2000}
              placeholder="Share your background, interests, and what you're looking to collaborate on..."
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full text-xs p-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="flex justify-end">
            <Button
              type="submit"
              disabled={saving}
              className="bg-indigo-600 hover:bg-indigo-700 text-xs"
            >
              {saving ? (
                <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5 mr-1.5" />
              )}
              Save Profile
            </Button>
          </div>
        </form>
      )}

      {/* Plan & AI Quota */}
      <div className="border-t border-gray-100 pt-5 space-y-3">
        <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
          <CreditCard className="w-4 h-4 text-indigo-600" />
          Subscription Plan &amp; AI Quota
        </h3>
        <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 flex flex-wrap justify-between items-center gap-4 text-xs">
          <div>
            <p className="font-bold text-gray-900">
              Plan:{" "}
              <span className="uppercase text-indigo-700">
                {subscription?.entitlements.label ?? "Free"}
              </span>
            </p>
            <p className="text-gray-500 mt-0.5">
              Status: {subscription?.status ?? "active"} · Max orgs:{" "}
              {subscription?.entitlements.maxOrganizations ?? 1}
            </p>
          </div>
          <div className="text-right">
            <p className="font-semibold text-gray-700">
              AI Requests (24h): {usageToday} /{" "}
              {subscription?.entitlements.dailyAiRequests ?? 10}
            </p>
          </div>
        </div>
      </div>

      {/* GDPR Privacy Controls */}
      <div className="border-t border-gray-100 pt-5 space-y-4">
        <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-gray-700" />
          Privacy &amp; Data Controls (GDPR)
        </h3>
        <div className="flex flex-wrap items-center justify-between gap-3 bg-gray-50 border border-gray-200 rounded-xl p-4">
          <div className="text-xs">
            <p className="font-semibold text-gray-900">Export Your Personal Data</p>
            <p className="text-gray-500 mt-0.5">
              Download a JSON copy of your profile, posts, comments, connections, messages, and AI history.
            </p>
          </div>
          <a
            href="/api/account/export"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-gray-300 text-xs font-semibold text-gray-800 hover:bg-gray-100"
          >
            <Download className="w-3.5 h-3.5" /> Export JSON
          </a>
        </div>

        <div className="bg-red-50/60 border border-red-200 rounded-xl p-4 space-y-3">
          <div className="text-xs text-red-900">
            <p className="font-bold">Delete Application Data</p>
            <p className="mt-0.5 text-red-800">
              Permanently deletes your Nexivra database records (posts, comments, messages, applications). Type{" "}
              <code className="font-mono bg-red-100 px-1 rounded">DELETE MY ACCOUNT</code> to confirm.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={deleteConfirm}
              onChange={(e) => setDeleteConfirm(e.target.value)}
              placeholder="DELETE MY ACCOUNT"
              className="flex-1 min-w-[200px] text-xs px-3 py-2 border border-red-200 rounded-lg bg-white"
            />
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={deleting || deleteConfirm !== "DELETE MY ACCOUNT"}
              onClick={handleDeleteAccountData}
              className="text-xs"
            >
              {deleting ? (
                <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />
              ) : (
                <Trash2 className="w-3.5 h-3.5 mr-1" />
              )}
              Delete My Data
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
