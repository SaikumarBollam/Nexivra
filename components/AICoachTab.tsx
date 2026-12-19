"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Bot,
  Briefcase,
  FileText,
  Loader2,
  Send,
  Sparkles,
  Trash2,
  User,
} from "lucide-react";
import { toast } from "sonner";
import { useCurrentSession } from "@/components/auth/AuthProvider";
import type { JobMatchDTO } from "@/types/domain";

interface Message {
  id: string;
  sender: "user" | "ai" | "error";
  text: string;
  meta?: string;
}

const welcomeMessage: Message = {
  id: "welcome",
  sender: "ai",
  text: "Hello! I am your Nexivra AI Career Coach.\n\nI can help you:\n1. Draft professional posts and networking outreach messages.\n2. Structure your resume and highlight measurable impact.\n3. Prepare for technical, system design, or product interviews.\n4. Explore career progression pathways.\n\nNote: Live responses require signing in and a configured GEMINI_API_KEY on the server.",
};

const quickPrompts = [
  "Draft a post about joining a new engineering team",
  "How should I structure a System Design interview answer?",
  "Give me a resume outline for a Product Management transition",
  "Write a brief networking message requesting an informational chat",
];

type Mode = "chat" | "resume" | "matches";

export default function AICoachTab() {
  const { isSignedIn, isConfigured } = useCurrentSession();
  const [mode, setMode] = useState<Mode>("chat");

  // Chat state
  const [messages, setMessages] = useState<Message[]>([welcomeMessage]);
  const [inputText, setInputText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Resume analyzer state
  const [targetRole, setTargetRole] = useState("");
  const [resumeText, setResumeText] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [resumeLoading, setResumeLoading] = useState(false);
  const [resumeResult, setResumeResult] = useState<{
    text: string;
    model?: string;
    disclaimer?: string;
  } | null>(null);
  const [resumeError, setResumeError] = useState<string | null>(null);

  // Job matches state
  const [matches, setMatches] = useState<JobMatchDTO[]>([]);
  const [matchesLoading, setMatchesLoading] = useState(false);
  const [matchesError, setMatchesError] = useState<string | null>(null);

  useEffect(() => {
    if (mode === "chat") {
      chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isLoading, mode]);

  useEffect(() => {
    if (mode !== "matches" || !isSignedIn) return;
    let active = true;
    const loadMatches = async () => {
      setMatchesLoading(true);
      setMatchesError(null);
      try {
        const res = await fetch("/api/recommendations/jobs", { cache: "no-store" });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          if (active) setMatchesError(data?.error?.message || "Unable to load matches.");
          return;
        }
        if (active) setMatches(Array.isArray(data?.matches) ? data.matches : []);
      } catch {
        if (active) setMatchesError("Network error while loading matched jobs.");
      } finally {
        if (active) setMatchesLoading(false);
      }
    };
    loadMatches();
    return () => {
      active = false;
    };
  }, [mode, isSignedIn]);

  const handleSendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || isLoading) return;

    setMessages((prev) => [
      ...prev,
      { id: crypto.randomUUID(), sender: "user", text: trimmed },
    ]);
    setInputText("");
    setIsLoading(true);

    try {
      const response = await fetch("/api/gemini/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: trimmed }),
      });

      const data = await response.json().catch(() => null);
      if (!response.ok) {
        const errorMessage =
          response.status === 401
            ? "Please sign in to use the AI Career Coach."
            : response.status === 429
              ? data?.error?.message || "Rate limit or daily plan quota reached."
              : response.status === 503
                ? data?.error?.message || "GEMINI_API_KEY is not configured."
                : data?.error?.message || "Failed to generate AI response.";

        setMessages((prev) => [
          ...prev,
          { id: crypto.randomUUID(), sender: "error", text: errorMessage },
        ]);
        toast.error(errorMessage);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          sender: "ai",
          text: data.text,
          meta: `${data.model} · ${data.promptVersion}`,
        },
      ]);
    } catch {
      const msg = "Network error while contacting the AI Career Coach.";
      setMessages((prev) => [
        ...prev,
        { id: crypto.randomUUID(), sender: "error", text: msg },
      ]);
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleResumeReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setResumeLoading(true);
    setResumeResult(null);
    setResumeError(null);

    try {
      const res = await fetch("/api/gemini/resume-review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetRole: targetRole.trim(),
          resumeText: resumeText.trim(),
          jobDescription: jobDescription.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const msg = data?.error?.message || "Failed to analyze resume.";
        setResumeError(msg);
        toast.error(msg);
        return;
      }
      setResumeResult({
        text: data.text,
        model: `${data.model} · ${data.promptVersion}`,
        disclaimer: data.disclaimer,
      });
      toast.success("Resume & skills-gap analysis complete.");
    } catch {
      const msg = "Network error while analyzing resume.";
      setResumeError(msg);
      toast.error(msg);
    } finally {
      setResumeLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm space-y-4">
      <div className="flex flex-wrap justify-between items-center gap-3 border-b border-gray-100 pb-3">
        <div>
          <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <Sparkles className="text-indigo-600" size={22} />
            Nexivra AI Intelligence
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Career coaching, skills-gap resume review, and deterministic job matching grounded in live database listings.
          </p>
        </div>
        {mode === "chat" && (
          <button
            type="button"
            onClick={() => {
              setMessages([welcomeMessage]);
              toast.success("Chat history cleared.");
            }}
            className="text-gray-400 hover:text-red-500 hover:bg-red-50 p-1.5 rounded-lg"
            aria-label="Clear chat history"
          >
            <Trash2 size={16} />
          </button>
        )}
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-wrap gap-2 border-b border-gray-100 pb-3">
        {(
          [
            { id: "chat", label: "Career Coach Chat", icon: <Bot size={14} /> },
            { id: "resume", label: "Resume & Skills-Gap", icon: <FileText size={14} /> },
            { id: "matches", label: "Matched Jobs", icon: <Briefcase size={14} /> },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setMode(item.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
              mode === item.id
                ? "bg-indigo-600 text-white"
                : "bg-gray-50 text-gray-600 hover:bg-gray-100"
            }`}
          >
            {item.icon}
            {item.label}
          </button>
        ))}
      </div>

      {(!isConfigured || !isSignedIn) && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2 text-xs text-amber-900 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
          <span>
            {!isConfigured
              ? "Configure Clerk keys and GEMINI_API_KEY to enable live AI intelligence."
              : "Sign in to use AI coaching, resume review, and personalized job matching."}
          </span>
        </div>
      )}

      {mode === "chat" && (
        <div className="h-[460px] flex flex-col justify-between">
          <div className="flex-1 overflow-y-auto py-3 space-y-4 pr-1 min-h-0">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-3 max-w-[85%] ${msg.sender === "user" ? "ml-auto flex-row-reverse" : ""}`}
              >
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                    msg.sender === "user"
                      ? "bg-indigo-600 text-white"
                      : msg.sender === "error"
                        ? "bg-red-100 text-red-600"
                        : "bg-gray-100 text-gray-600"
                  }`}
                >
                  {msg.sender === "user" ? (
                    <User size={15} />
                  ) : msg.sender === "error" ? (
                    <AlertCircle size={15} />
                  ) : (
                    <Bot size={15} />
                  )}
                </div>
                <div
                  className={`rounded-2xl px-4 py-3 text-xs leading-relaxed whitespace-pre-wrap ${
                    msg.sender === "user"
                      ? "bg-indigo-600 text-white rounded-tr-none"
                      : msg.sender === "error"
                        ? "bg-red-50 text-red-800 rounded-tl-none border border-red-200"
                        : "bg-gray-50 text-gray-800 rounded-tl-none border border-gray-100"
                  }`}
                >
                  <p>{msg.text}</p>
                  {msg.meta && (
                    <p className="text-[10px] text-gray-400 mt-2 pt-1.5 border-t border-gray-200/70">
                      {msg.meta}
                    </p>
                  )}
                </div>
              </div>
            ))}
            {isLoading && (
              <div className="flex gap-3 max-w-[85%]">
                <div className="w-8 h-8 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center flex-shrink-0">
                  <Bot size={15} />
                </div>
                <div className="bg-gray-50 border border-gray-100 rounded-2xl rounded-tl-none px-4 py-3 flex items-center gap-1.5">
                  <span className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce" />
                  <span className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                  <span className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          <div className="border-t border-gray-100 pt-3 flex-shrink-0 space-y-2.5">
            {messages.length === 1 && (
              <div className="flex flex-wrap gap-2">
                {quickPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => handleSendMessage(prompt)}
                    className="bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[10px] px-2.5 py-1.5 rounded-full font-semibold flex items-center gap-1 text-left"
                  >
                    {prompt}
                    <ArrowRight size={10} />
                  </button>
                ))}
              </div>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage(inputText);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                placeholder="Ask AI Coach about your career, resume, or interviews..."
                className="flex-1 px-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-xs"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                maxLength={4000}
                disabled={isLoading}
              />
              <button
                type="submit"
                disabled={!inputText.trim() || isLoading}
                aria-label="Send prompt"
                className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white p-2.5 rounded-xl"
              >
                <Send size={15} />
              </button>
            </form>
          </div>
        </div>
      )}

      {mode === "resume" && (
        <div className="space-y-4">
          <form onSubmit={handleResumeReview} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">
                Target Role *
              </label>
              <input
                type="text"
                placeholder="e.g. Senior Full-Stack Engineer"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                required
                minLength={2}
                maxLength={120}
                className="w-full text-xs p-2.5 border border-gray-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">
                Resume Text * (min 50 chars)
              </label>
              <textarea
                rows={6}
                placeholder="Paste your resume text here (avoid including sensitive IDs like SSN)..."
                value={resumeText}
                onChange={(e) => setResumeText(e.target.value)}
                required
                minLength={50}
                maxLength={12000}
                className="w-full text-xs p-2.5 border border-gray-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">
                Target Job Description (optional)
              </label>
              <textarea
                rows={3}
                placeholder="Paste a job description for tighter skills-gap comparison..."
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                maxLength={4000}
                className="w-full text-xs p-2.5 border border-gray-200 rounded-lg"
              />
            </div>
            <button
              type="submit"
              disabled={resumeLoading}
              className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              {resumeLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Analyzing Resume...
                </>
              ) : (
                <>
                  <Sparkles size={14} /> Run Resume &amp; Skills-Gap Review
                </>
              )}
            </button>
          </form>

          {resumeError && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-xs text-red-800 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
              <span>{resumeError}</span>
            </div>
          )}

          {resumeResult && (
            <div className="border border-indigo-200 bg-indigo-50/20 rounded-xl p-4 space-y-2">
              <div className="flex justify-between text-[11px] font-bold text-indigo-900 border-b border-indigo-100 pb-2">
                <span>Skills-Gap Analysis</span>
                <span className="font-normal text-gray-500">{resumeResult.model}</span>
              </div>
              <div className="text-xs text-gray-800 whitespace-pre-wrap leading-relaxed">
                {resumeResult.text}
              </div>
              {resumeResult.disclaimer && (
                <p className="text-[10px] text-amber-800 bg-amber-50 border border-amber-100 rounded px-2.5 py-1.5">
                  {resumeResult.disclaimer}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {mode === "matches" && (
        <div className="space-y-3">
          {matchesLoading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="w-5 h-5 animate-spin text-gray-400" />
            </div>
          ) : matchesError ? (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3.5 text-xs text-amber-900 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
              <span>{matchesError}</span>
            </div>
          ) : matches.length === 0 ? (
            <div className="text-center py-10 border border-dashed border-gray-200 rounded-xl text-xs text-gray-500 space-y-2">
              <p className="font-semibold text-gray-700">No job matches available yet.</p>
              <p>Add your skills in your profile and ensure open jobs exist in the Jobs portal.</p>
              <Link href="/?tab=profile" className="text-indigo-600 font-semibold hover:underline inline-block">
                Update Profile Skills →
              </Link>
            </div>
          ) : (
            matches.map((match) => (
              <div
                key={match.job.id}
                className="border border-gray-100 rounded-xl p-4 flex flex-col sm:flex-row justify-between gap-3 hover:border-indigo-200 transition-colors"
              >
                <div className="space-y-1">
                  <h3 className="font-bold text-sm text-gray-900">{match.job.title}</h3>
                  <p className="text-xs text-gray-500">
                    {match.job.company} · {match.job.location}
                  </p>
                  {match.matchedSkills.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {match.matchedSkills.map((skill) => (
                        <span
                          key={skill}
                          className="bg-emerald-50 text-emerald-700 text-[10px] px-2 py-0.5 rounded-full font-semibold"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2">
                  <span className="bg-indigo-50 text-indigo-700 text-xs font-black px-2.5 py-1 rounded-lg">
                    {match.matchScore}% match
                  </span>
                  <Link
                    href="/?tab=jobs"
                    className="text-xs font-semibold text-indigo-600 hover:underline"
                  >
                    View Job →
                  </Link>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
