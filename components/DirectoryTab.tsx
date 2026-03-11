"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Briefcase,
  Check,
  Clock,
  GraduationCap,
  Loader2,
  MapPin,
  MessageSquare,
  Search,
  UserPlus,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useCurrentSession } from "@/components/auth/AuthProvider";
import ProfilePhoto from "@/components/shared/ProfilePhoto";
import type { ConnectionRequestDTO, DirectoryMemberDTO } from "@/types/domain";

export default function DirectoryTab() {
  const { isSignedIn } = useCurrentSession();
  const [members, setMembers] = useState<DirectoryMemberDTO[]>([]);
  const [requests, setRequests] = useState<ConnectionRequestDTO[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedYear, setSelectedYear] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const fetchDirectory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (searchTerm.trim()) params.set("q", searchTerm.trim());
      if (selectedYear !== "all") params.set("year", selectedYear);

      const res = await fetch(`/api/directory?${params.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error?.message || "Unable to load member directory.");
        setMembers([]);
        return;
      }
      setMembers(Array.isArray(data?.members) ? data.members : []);
    } catch {
      setError("Network error while loading directory.");
    } finally {
      setLoading(false);
    }
  }, [searchTerm, selectedYear]);

  const fetchRequests = useCallback(async () => {
    if (!isSignedIn) {
      setRequests([]);
      return;
    }
    try {
      const res = await fetch("/api/connections", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setRequests(Array.isArray(data?.requests) ? data.requests : []);
    } catch {
      // Non-blocking
    }
  }, [isSignedIn]);

  useEffect(() => {
    const handle = setTimeout(fetchDirectory, 200);
    return () => clearTimeout(handle);
  }, [fetchDirectory]);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  const handleConnect = async (member: DirectoryMemberDTO) => {
    if (!isSignedIn) {
      toast.error("Please sign in to connect with members.");
      return;
    }
    setBusyId(member.userId);
    try {
      const res = await fetch("/api/connections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipientId: member.userId }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(data?.error?.message || "Unable to send connection request.");
        return;
      }
      setMembers((prev) =>
        prev.map((m) =>
          m.userId === member.userId ? { ...m, connectionStatus: "pending_sent" } : m
        )
      );
      toast.success(`Connection request sent to ${member.firstName}.`);
    } catch {
      toast.error("Network error while sending request.");
    } finally {
      setBusyId(null);
    }
  };

  const handleRespond = async (
    requesterId: string,
    status: "accepted" | "rejected"
  ) => {
    setBusyId(requesterId);
    try {
      const res = await fetch(`/api/connections/${encodeURIComponent(requesterId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(data?.error?.message || "Unable to respond to request.");
        return;
      }
      setRequests((prev) => prev.filter((r) => r.requesterId !== requesterId));
      setMembers((prev) =>
        prev.map((m) =>
          m.userId === requesterId ? { ...m, connectionStatus: status } : m
        )
      );
      toast.success(status === "accepted" ? "Connection accepted." : "Request declined.");
    } catch {
      toast.error("Network error while responding to request.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm space-y-6">
      <div className="border-b border-gray-100 pb-4 flex flex-wrap justify-between items-center gap-3">
        <div>
          <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <GraduationCap className="text-indigo-600" size={24} />
            Network &amp; Alumni Directory
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            Discover real members, send connection requests, and start direct conversations.
          </p>
        </div>
        {isSignedIn && (
          <Link
            href="/?tab=profile"
            className="text-xs font-semibold text-indigo-600 hover:underline"
          >
            Update your profile →
          </Link>
        )}
      </div>

      {requests.length > 0 && (
        <div className="bg-indigo-50/40 border border-indigo-100 rounded-xl p-4 space-y-3">
          <h3 className="text-xs font-bold text-indigo-900">
            Incoming Connection Requests ({requests.length})
          </h3>
          <div className="space-y-2">
            {requests.map((req) => (
              <div
                key={req.requesterId}
                className="bg-white rounded-lg border border-indigo-100 p-3 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <ProfilePhoto src={req.profilePhoto} className="w-10 h-10" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-gray-900 truncate">
                      {req.firstName} {req.lastName}
                    </p>
                    <p className="text-[11px] text-gray-500 truncate">
                      {req.headline || req.company || "Nexivra Member"}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <button
                    type="button"
                    disabled={busyId === req.requesterId}
                    onClick={() => handleRespond(req.requesterId, "accepted")}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold px-3 py-1.5 rounded-lg flex items-center gap-1 disabled:opacity-50"
                  >
                    <Check size={13} /> Accept
                  </button>
                  <button
                    type="button"
                    disabled={busyId === req.requesterId}
                    onClick={() => handleRespond(req.requesterId, "rejected")}
                    className="border border-gray-200 hover:bg-gray-50 text-gray-600 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg flex items-center gap-1 disabled:opacity-50"
                  >
                    <X size={13} /> Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 text-gray-400" size={16} />
          <input
            type="text"
            placeholder="Search by name, company, role, degree, or skill..."
            className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-xs"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <select
          className="border border-gray-200 rounded-lg px-3 py-2 text-xs text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          value={selectedYear}
          onChange={(e) => setSelectedYear(e.target.value)}
        >
          <option value="all">Graduation Year (All)</option>
          {Array.from({ length: 16 }, (_, idx) => 2026 - idx).map((year) => (
            <option key={year} value={String(year)}>
              {year}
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
        <div className="flex items-center justify-center py-12 text-xs text-gray-500 gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          Loading directory...
        </div>
      ) : members.length === 0 ? (
        <div className="text-center py-12 text-gray-400 border border-dashed border-gray-200 rounded-xl">
          <p className="text-sm font-semibold text-gray-600">No members found</p>
          <p className="text-xs mt-1">
            {searchTerm || selectedYear !== "all"
              ? "Try resetting your filters."
              : "Once members sign in and save their profiles, they will appear here."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {members.map((member) => (
            <div
              key={member.userId}
              className="border border-gray-100 rounded-xl p-4 hover:shadow-sm hover:border-indigo-100 transition-all flex gap-3.5"
            >
              <ProfilePhoto
                src={member.profilePhoto}
                className="w-14 h-14 border border-indigo-50"
              />
              <div className="flex-1 min-w-0">
                <h3 className="font-bold text-gray-900 text-sm truncate">
                  {member.firstName} {member.lastName}
                  {member.isSelf && (
                    <span className="ml-2 text-[10px] font-semibold bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded">
                      You
                    </span>
                  )}
                </h3>
                {member.headline && (
                  <p className="text-xs text-gray-600 mt-0.5 line-clamp-1">{member.headline}</p>
                )}
                {member.company && (
                  <p className="text-[11px] text-gray-600 flex items-center gap-1 mt-1.5">
                    <Briefcase size={12} className="text-gray-400" />
                    {member.company}
                  </p>
                )}
                {(member.degree || member.graduationYear) && (
                  <p className="text-[11px] text-gray-500 flex items-center gap-1 mt-0.5">
                    <GraduationCap size={12} className="text-gray-400" />
                    {[member.degree, member.graduationYear].filter(Boolean).join(" · ")}
                  </p>
                )}
                {member.location && (
                  <p className="text-[11px] text-gray-500 flex items-center gap-1 mt-0.5">
                    <MapPin size={12} className="text-gray-400" />
                    {member.location}
                  </p>
                )}

                {member.skills.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-2.5">
                    {member.skills.slice(0, 6).map((skill) => (
                      <span
                        key={skill}
                        className="bg-indigo-50 text-indigo-700 text-[10px] px-2 py-0.5 rounded-full font-medium"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                )}

                {!member.isSelf && (
                  <div className="flex gap-2 mt-3.5">
                    {member.connectionStatus === "accepted" ? (
                      <span className="flex-1 flex items-center justify-center gap-1 py-1.5 px-3 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <Check size={13} /> Connected
                      </span>
                    ) : member.connectionStatus === "pending_sent" ? (
                      <span className="flex-1 flex items-center justify-center gap-1 py-1.5 px-3 rounded-lg text-xs font-semibold bg-gray-50 text-gray-500 border border-gray-200">
                        <Clock size={13} /> Pending
                      </span>
                    ) : member.connectionStatus === "pending_received" ? (
                      <button
                        type="button"
                        disabled={busyId === member.userId}
                        onClick={() => handleRespond(member.userId, "accepted")}
                        className="flex-1 flex items-center justify-center gap-1 py-1.5 px-3 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
                      >
                        <Check size={13} /> Accept Request
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busyId === member.userId}
                        onClick={() => handleConnect(member)}
                        className="flex-1 flex items-center justify-center gap-1 py-1.5 px-3 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
                      >
                        <UserPlus size={13} /> Connect
                      </button>
                    )}

                    <Link
                      href={`/?tab=messages&peer=${encodeURIComponent(member.userId)}`}
                      className="flex items-center justify-center gap-1 py-1.5 px-3 rounded-lg text-xs font-semibold border border-gray-200 text-gray-700 hover:bg-gray-50"
                    >
                      <MessageSquare size={13} /> Message
                    </Link>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
