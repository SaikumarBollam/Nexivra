"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Calendar,
  Check,
  Clock,
  Loader2,
  MapPin,
  Plus,
  Send,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { useCurrentSession } from "@/components/auth/AuthProvider";
import type { EventDTO, EventType } from "@/types/domain";

export default function EventsTab() {
  const { isSignedIn } = useCurrentSession();
  const [events, setEvents] = useState<EventDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showHostForm, setShowHostForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [newTitle, setNewTitle] = useState("");
  const [newDate, setNewDate] = useState("");
  const [newTime, setNewTime] = useState("");
  const [newLocation, setNewLocation] = useState("");
  const [newMeetingLink, setNewMeetingLink] = useState("");
  const [newType, setNewType] = useState<EventType>("Virtual");
  const [newDesc, setNewDesc] = useState("");

  const fetchEvents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/events", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error?.message || "Unable to load events.");
        setEvents([]);
        return;
      }
      setEvents(Array.isArray(data?.events) ? data.events : []);
    } catch {
      setError("Network error while loading events.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  const handleRsvp = async (event: EventDTO) => {
    if (!isSignedIn) {
      toast.error("Please sign in to RSVP.");
      return;
    }
    setBusyId(event.id);
    try {
      const res = await fetch(`/api/events/${encodeURIComponent(event.id)}/rsvp`, {
        method: "POST",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(data?.error?.message || "Failed to update RSVP.");
        return;
      }
      setEvents((prev) =>
        prev.map((e) =>
          e.id === event.id
            ? {
                ...e,
                isRegistered: Boolean(data.registered),
                attendeesCount: Number(data.attendeesCount ?? e.attendeesCount),
              }
            : e
        )
      );
      toast.success(data.registered ? `RSVP confirmed for "${event.title}".` : "RSVP cancelled.");
    } catch {
      toast.error("Network error while updating RSVP.");
    } finally {
      setBusyId(null);
    }
  };

  const handleHostEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      toast.error("Please sign in to host an event.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle.trim(),
          description: newDesc.trim(),
          eventType: newType,
          displayDate: newDate.trim(),
          displayTime: newTime.trim(),
          location: newLocation.trim(),
          meetingLink: newMeetingLink.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(data?.error?.message || "Failed to create event.");
        return;
      }
      setEvents((prev) => [data as EventDTO, ...prev]);
      toast.success(`Event "${newTitle}" created.`);
      setNewTitle("");
      setNewDate("");
      setNewTime("");
      setNewLocation("");
      setNewMeetingLink("");
      setNewType("Virtual");
      setNewDesc("");
      setShowHostForm(false);
    } catch {
      toast.error("Network error while creating event.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-3 border-b border-gray-100 pb-4">
        <div>
          <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <Calendar className="text-indigo-600" size={24} />
            Events &amp; Workshops Hub
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            Host and RSVP to technical webinars, networking mixers, and career workshops.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (!isSignedIn) {
              toast.error("Please sign in to host an event.");
              return;
            }
            setShowHostForm((open) => !open);
          }}
          className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold px-4 py-2 rounded-lg flex items-center gap-1.5 shadow-sm"
        >
          <Plus size={16} />
          Host an Event
        </button>
      </div>

      {showHostForm && (
        <form
          onSubmit={handleHostEvent}
          className="bg-indigo-50/40 border border-indigo-100 rounded-xl p-5 space-y-3"
        >
          <h3 className="font-bold text-sm text-indigo-900">Create New Event</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="Event Title *"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              required
              minLength={3}
              className="text-xs p-2.5 border border-gray-200 rounded-lg bg-white"
            />
            <select
              value={newType}
              onChange={(e) => setNewType(e.target.value as EventType)}
              className="text-xs p-2.5 border border-gray-200 rounded-lg bg-white"
            >
              <option value="Virtual">Virtual</option>
              <option value="In-Person">In-Person</option>
              <option value="Hybrid">Hybrid</option>
            </select>
            <input
              type="text"
              placeholder="Date (e.g. Jan 20, 2027) *"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              required
              className="text-xs p-2.5 border border-gray-200 rounded-lg bg-white"
            />
            <input
              type="text"
              placeholder="Time (e.g. 6:00 PM - 7:30 PM IST) *"
              value={newTime}
              onChange={(e) => setNewTime(e.target.value)}
              required
              className="text-xs p-2.5 border border-gray-200 rounded-lg bg-white"
            />
            <input
              type="text"
              placeholder="Location / Platform *"
              value={newLocation}
              onChange={(e) => setNewLocation(e.target.value)}
              required
              className="text-xs p-2.5 border border-gray-200 rounded-lg bg-white"
            />
            <input
              type="url"
              placeholder="Meeting Link URL (optional)"
              value={newMeetingLink}
              onChange={(e) => setNewMeetingLink(e.target.value)}
              className="text-xs p-2.5 border border-gray-200 rounded-lg bg-white"
            />
          </div>
          <textarea
            placeholder="Agenda, speakers, and key takeaways * (min 10 chars)"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            required
            minLength={10}
            rows={3}
            className="w-full text-xs p-2.5 border border-gray-200 rounded-lg bg-white"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowHostForm(false)}
              className="px-4 py-2 border border-gray-200 rounded-lg text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-xs font-semibold flex items-center gap-1 disabled:opacity-50"
            >
              {submitting ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
              Host Event
            </button>
          </div>
        </form>
      )}

      {error && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-3.5 text-xs text-amber-900 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-12 text-xs text-gray-500 gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          Loading events...
        </div>
      ) : events.length === 0 ? (
        <div className="text-center py-12 text-gray-400 border border-dashed border-gray-200 rounded-xl">
          <p className="text-sm font-semibold text-gray-600">No upcoming events yet</p>
          <p className="text-xs mt-1">Host the first workshop or community meetup.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {events.map((event) => (
            <div
              key={event.id}
              className="border border-gray-100 rounded-xl p-5 flex flex-col md:flex-row justify-between gap-6 hover:shadow-sm transition-all"
            >
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <span
                    className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                      event.eventType === "Virtual"
                        ? "bg-blue-50 text-blue-700"
                        : event.eventType === "Hybrid"
                          ? "bg-purple-50 text-purple-700"
                          : "bg-orange-50 text-orange-700"
                    }`}
                  >
                    {event.eventType}
                  </span>
                  <span className="text-xs text-gray-400">
                    Hosted by <strong className="text-gray-600">{event.hostName}</strong>
                  </span>
                </div>

                <h3 className="font-bold text-gray-900 text-base mb-1.5">{event.title}</h3>
                <p className="text-xs text-gray-600 mb-3 leading-relaxed whitespace-pre-wrap">
                  {event.description}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-gray-500 border-t border-gray-50 pt-3">
                  <p className="flex items-center gap-1.5">
                    <Calendar size={13} className="text-indigo-500" />
                    {event.displayDate}
                  </p>
                  <p className="flex items-center gap-1.5">
                    <Clock size={13} className="text-indigo-500" />
                    {event.displayTime}
                  </p>
                  <p className="flex items-center gap-1.5 truncate">
                    <MapPin size={13} className="text-indigo-500" />
                    {event.meetingLink && event.isRegistered ? (
                      <a
                        href={event.meetingLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-indigo-600 hover:underline truncate"
                      >
                        {event.location} ↗
                      </a>
                    ) : (
                      event.location
                    )}
                  </p>
                </div>
              </div>

              <div className="flex flex-row md:flex-col justify-between items-center md:justify-center gap-3 border-t md:border-t-0 md:border-l border-gray-50 pt-3 md:pt-0 md:pl-6 min-w-[150px]">
                <div className="md:text-center">
                  <p className="text-xs text-gray-400 flex items-center gap-1 md:justify-center">
                    <Users size={13} /> Attendees
                  </p>
                  <p className="text-lg font-black text-gray-800">{event.attendeesCount}</p>
                </div>

                <button
                  type="button"
                  disabled={busyId === event.id}
                  onClick={() => handleRsvp(event)}
                  className={`w-full py-2 px-4 rounded-lg text-xs font-bold flex items-center justify-center gap-1 disabled:opacity-50 ${
                    event.isRegistered
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : "bg-indigo-600 text-white hover:bg-indigo-700"
                  }`}
                >
                  {event.isRegistered ? (
                    <>
                      <Check size={14} /> Registered
                    </>
                  ) : (
                    "RSVP to Join"
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
