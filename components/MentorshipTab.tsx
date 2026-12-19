"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Calendar,
  Check,
  Clock,
  GraduationCap,
  Loader2,
  Plus,
  Search,
  Video,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useCurrentSession } from "@/components/auth/AuthProvider";
import ProfilePhoto from "@/components/shared/ProfilePhoto";
import type { MentorDTO, MentorshipBookingDTO } from "@/types/domain";

function formatFee(cents: number, currency: string): string {
  if (cents <= 0) return "Free";
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(cents / 100);
  } catch {
    return `${currency} ${(cents / 100).toFixed(0)}`;
  }
}

export default function MentorshipTab() {
  const { user, isSignedIn } = useCurrentSession();
  const [mentors, setMentors] = useState<MentorDTO[]>([]);
  const [bookings, setBookings] = useState<MentorshipBookingDTO[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Mentor profile form
  const [showMentorForm, setShowMentorForm] = useState(false);
  const [mTitle, setMTitle] = useState("");
  const [mCompany, setMCompany] = useState("");
  const [mBio, setMBio] = useState("");
  const [mSkills, setMSkills] = useState("");
  const [mFee, setMFee] = useState("0");
  const [mCurrency, setMCurrency] = useState("INR");
  const [savingMentor, setSavingMentor] = useState(false);

  // Booking modal
  const [activeBookingMentor, setActiveBookingMentor] = useState<MentorDTO | null>(null);
  const [topic, setTopic] = useState("Mock Interview & Prep");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("10:00 AM - 10:45 AM");
  const [notes, setNotes] = useState("");
  const [bookingLoading, setBookingLoading] = useState(false);

  const fetchMentors = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (searchTerm.trim()) params.set("q", searchTerm.trim());
      const res = await fetch(`/api/mentors?${params.toString()}`, { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error?.message || "Unable to load mentors.");
        setMentors([]);
        return;
      }
      setMentors(Array.isArray(data?.mentors) ? data.mentors : []);
    } catch {
      setError("Network error while loading mentors.");
    } finally {
      setLoading(false);
    }
  }, [searchTerm]);

  const fetchBookings = useCallback(async () => {
    if (!isSignedIn) {
      setBookings([]);
      return;
    }
    try {
      const res = await fetch("/api/mentorship/bookings", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setBookings(Array.isArray(data?.bookings) ? data.bookings : []);
    } catch {
      // Non-blocking
    }
  }, [isSignedIn]);

  useEffect(() => {
    const timer = setTimeout(fetchMentors, 200);
    return () => clearTimeout(timer);
  }, [fetchMentors]);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  const handleSaveMentor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      toast.error("Please sign in first.");
      return;
    }
    setSavingMentor(true);
    try {
      const feeCents = Math.max(0, Math.round(Number(mFee || 0) * 100));
      const skills = mSkills
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await fetch("/api/mentors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: mTitle.trim(),
          company: mCompany.trim(),
          bio: mBio.trim(),
          skills,
          sessionFeeCents: feeCents,
          currency: mCurrency,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(data?.error?.message || "Failed to save mentor profile.");
        return;
      }
      toast.success("Mentor profile saved.");
      setShowMentorForm(false);
      fetchMentors();
    } catch {
      toast.error("Network error while saving mentor profile.");
    } finally {
      setSavingMentor(false);
    }
  };

  const handleBookSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBookingMentor || !isSignedIn) return;
    setBookingLoading(true);
    try {
      const res = await fetch("/api/mentorship/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mentorId: activeBookingMentor.userId,
          topic,
          scheduledDate: date,
          timeSlot: time,
          notes: notes.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(data?.error?.message || "Failed to request session.");
        return;
      }
      toast.success(`Session request sent to ${activeBookingMentor.name}.`);
      setActiveBookingMentor(null);
      setDate("");
      setNotes("");
      fetchBookings();
    } catch {
      toast.error("Network error while booking session.");
    } finally {
      setBookingLoading(false);
    }
  };

  const handleBookingStatus = async (
    bookingId: string,
    status: "confirmed" | "completed" | "cancelled"
  ) => {
    try {
      const res = await fetch(`/api/mentorship/bookings/${encodeURIComponent(bookingId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(data?.error?.message || "Failed to update session status.");
        return;
      }
      setBookings((prev) =>
        prev.map((b) => (b.id === bookingId ? { ...b, status } : b))
      );
      toast.success(`Session marked ${status}.`);
    } catch {
      toast.error("Network error while updating session.");
    }
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-3 border-b border-gray-100 pb-4">
        <div>
          <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <GraduationCap className="text-indigo-600" size={24} />
            Mentorship Program
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            Discover mentors, request 1:1 sessions, and track scheduled mentorship calls. (Online payment checkout arrives in Phase 6.)
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (!isSignedIn) {
              toast.error("Please sign in to become a mentor.");
              return;
            }
            setShowMentorForm((v) => !v);
          }}
          className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold px-4 py-2 rounded-lg flex items-center gap-1.5 shadow-sm"
        >
          <Plus size={15} /> Become a Mentor
        </button>
      </div>

      {showMentorForm && (
        <form
          onSubmit={handleSaveMentor}
          className="bg-indigo-50/40 border border-indigo-100 rounded-xl p-5 space-y-3"
        >
          <h3 className="text-sm font-bold text-indigo-900">Your Mentor Listing</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="Title (e.g. Staff Engineer) *"
              value={mTitle}
              onChange={(e) => setMTitle(e.target.value)}
              required
              className="text-xs p-2.5 border border-gray-200 rounded-lg bg-white"
            />
            <input
              type="text"
              placeholder="Company *"
              value={mCompany}
              onChange={(e) => setMCompany(e.target.value)}
              required
              className="text-xs p-2.5 border border-gray-200 rounded-lg bg-white"
            />
            <input
              type="text"
              placeholder="Skills (comma separated) *"
              value={mSkills}
              onChange={(e) => setMSkills(e.target.value)}
              required
              className="text-xs p-2.5 border border-gray-200 rounded-lg bg-white"
            />
            <div className="flex gap-2">
              <input
                type="number"
                min={0}
                step="1"
                placeholder="Fee (0 = Free)"
                value={mFee}
                onChange={(e) => setMFee(e.target.value)}
                className="flex-1 text-xs p-2.5 border border-gray-200 rounded-lg bg-white"
              />
              <select
                value={mCurrency}
                onChange={(e) => setMCurrency(e.target.value)}
                className="text-xs p-2.5 border border-gray-200 rounded-lg bg-white"
              >
                <option value="INR">INR</option>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
              </select>
            </div>
          </div>
          <textarea
            placeholder="Share your experience and how you help mentees * (min 10 chars)"
            value={mBio}
            onChange={(e) => setMBio(e.target.value)}
            required
            minLength={10}
            rows={3}
            className="w-full text-xs p-2.5 border border-gray-200 rounded-lg bg-white"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowMentorForm(false)}
              className="px-3 py-1.5 border border-gray-200 rounded-lg text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingMentor}
              className="px-4 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-semibold disabled:opacity-50"
            >
              {savingMentor ? "Saving..." : "Publish Mentor Profile"}
            </button>
          </div>
        </form>
      )}

      {bookings.length > 0 && (
        <div className="border border-emerald-100 bg-emerald-50/30 rounded-xl p-5 space-y-3">
          <h3 className="font-bold text-sm text-emerald-900 flex items-center gap-1.5">
            <Video className="text-emerald-600" size={16} />
            Your Mentorship Sessions ({bookings.length})
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {bookings.map((b) => (
              <div
                key={b.id}
                className="bg-white border border-emerald-100 rounded-lg p-3.5 space-y-2 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-gray-900">
                      {b.roleInBooking === "mentor" ? b.menteeName : b.mentorName}
                    </p>
                    <p className="text-[11px] text-gray-500">
                      {b.topic} · {b.roleInBooking === "mentor" ? "Mentee" : "Mentor"}
                    </p>
                    <p className="text-[10px] text-indigo-600 font-semibold flex items-center gap-1 mt-1">
                      <Calendar size={11} /> {b.scheduledDate} | <Clock size={11} /> {b.timeSlot}
                    </p>
                  </div>
                  <span className="bg-gray-100 text-gray-700 text-[10px] font-bold px-2 py-0.5 rounded capitalize">
                    {b.status}
                  </span>
                </div>
                {b.status !== "cancelled" && b.status !== "completed" && (
                  <div className="flex gap-1.5 pt-1">
                    {b.roleInBooking === "mentor" && b.status === "requested" && (
                      <button
                        type="button"
                        onClick={() => handleBookingStatus(b.id, "confirmed")}
                        className="text-[10px] font-semibold px-2.5 py-1 rounded bg-emerald-600 text-white flex items-center gap-1"
                      >
                        <Check size={11} /> Confirm
                      </button>
                    )}
                    {b.roleInBooking === "mentor" && b.status === "confirmed" && (
                      <button
                        type="button"
                        onClick={() => handleBookingStatus(b.id, "completed")}
                        className="text-[10px] font-semibold px-2.5 py-1 rounded bg-indigo-600 text-white"
                      >
                        Mark Complete
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleBookingStatus(b.id, "cancelled")}
                      className="text-[10px] font-semibold px-2.5 py-1 rounded border border-gray-200 text-gray-600 flex items-center gap-1"
                    >
                      <X size={11} /> Cancel
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="relative">
        <Search className="absolute left-3 top-2.5 text-gray-400" size={16} />
        <input
          type="text"
          placeholder="Search mentors by name, skill, title, or company..."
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
          Loading mentors...
        </div>
      ) : mentors.length === 0 ? (
        <div className="text-center py-12 text-gray-400 border border-dashed border-gray-200 rounded-xl">
          <p className="text-sm font-semibold text-gray-600">No active mentors listed yet</p>
          <p className="text-xs mt-1">Click &ldquo;Become a Mentor&rdquo; to offer guidance to the community.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {mentors.map((mentor) => {
            const isSelf = user?.userId === mentor.userId;
            return (
              <div
                key={mentor.userId}
                className="border border-gray-100 rounded-xl p-5 flex flex-col justify-between hover:shadow-sm transition-all"
              >
                <div>
                  <div className="flex gap-3 mb-3">
                    <ProfilePhoto src={mentor.profilePhoto} className="w-12 h-12" />
                    <div className="min-w-0">
                      <h3 className="font-bold text-gray-900 text-sm">{mentor.name}</h3>
                      <p className="text-xs text-gray-500 font-medium">
                        {mentor.title} at <span className="text-indigo-600">{mentor.company}</span>
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-gray-600 leading-relaxed mb-3 border-l-2 border-indigo-100 pl-2">
                    {mentor.bio}
                  </p>
                  <div className="flex flex-wrap gap-1.5 mb-4">
                    {mentor.skills.map((skill) => (
                      <span
                        key={skill}
                        className="bg-indigo-50 text-indigo-700 text-[10px] px-2 py-0.5 rounded font-medium"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-gray-50 pt-3">
                  <div>
                    <p className="text-[10px] text-gray-400 uppercase font-bold">Session Rate</p>
                    <p className="text-base font-black text-indigo-600">
                      {formatFee(mentor.sessionFeeCents, mentor.currency)}
                    </p>
                  </div>
                  {!isSelf && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!isSignedIn) {
                          toast.error("Please sign in to request a session.");
                          return;
                        }
                        setActiveBookingMentor(mentor);
                      }}
                      className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold px-4 py-2 rounded-lg flex items-center gap-1"
                    >
                      <Calendar size={14} /> Request Session
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {activeBookingMentor && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl border border-gray-100 max-w-md w-full p-6 space-y-4">
            <div className="flex justify-between items-start">
              <div>
                <h3 className="font-bold text-gray-900 text-base">Request 1:1 Session</h3>
                <p className="text-xs text-indigo-600 font-semibold">
                  With {activeBookingMentor.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveBookingMentor(null)}
                className="text-gray-400 hover:text-gray-700"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleBookSession} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Topic *</label>
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  required
                  className="w-full text-xs p-2.5 border border-gray-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Date *</label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                  className="w-full text-xs p-2.5 border border-gray-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Time Slot *</label>
                <select
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="w-full text-xs p-2.5 border border-gray-200 rounded-lg bg-white"
                >
                  <option value="09:00 AM - 09:45 AM">09:00 AM - 09:45 AM</option>
                  <option value="10:00 AM - 10:45 AM">10:00 AM - 10:45 AM</option>
                  <option value="02:00 PM - 02:45 PM">02:00 PM - 02:45 PM</option>
                  <option value="04:00 PM - 04:45 PM">04:00 PM - 04:45 PM</option>
                  <option value="06:30 PM - 07:15 PM">06:30 PM - 07:15 PM</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">
                  Goals / Questions (optional)
                </label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full text-xs p-2.5 border border-gray-200 rounded-lg"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setActiveBookingMentor(null)}
                  className="flex-1 py-2 border border-gray-200 rounded-lg text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={bookingLoading}
                  className="flex-1 py-2 bg-indigo-600 text-white rounded-lg text-xs font-bold disabled:opacity-50"
                >
                  {bookingLoading ? "Requesting..." : "Send Request"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
