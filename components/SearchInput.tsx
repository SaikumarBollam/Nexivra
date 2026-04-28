"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  BriefcaseBusiness,
  Building2,
  Loader2,
  MessageSquare,
  Rocket,
  Search,
  Users,
  X,
} from "lucide-react";
import type { GlobalSearchResultDTO } from "@/types/domain";
import { Input } from "./ui/input";

function SearchInputContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialQuery = searchParams?.get("q") ?? "";
  const [query, setQuery] = useState(initialQuery);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<GlobalSearchResultDTO | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults(null);
      setError(null);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal }
        );
        if (!res.ok) {
          setResults(null);
          setError(
            res.status === 503
              ? "Search is unavailable until the database is configured."
              : "Unable to load search results."
          );
          return;
        }
        const data = (await res.json()) as GlobalSearchResultDTO;
        setResults(data);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setResults(null);
          setError("Unable to load search results.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 280);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const applySearch = (nextQuery: string) => {
    const params = new URLSearchParams(searchParams?.toString() ?? "");
    const trimmed = nextQuery.trim();
    if (trimmed) {
      params.set("q", trimmed);
      params.set("tab", "home");
    } else {
      params.delete("q");
      if (!params.get("tab")) {
        params.set("tab", "home");
      }
    }
    setOpen(false);
    router.push(`/?${params.toString()}`);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    applySearch(query);
  };

  const handleClear = () => {
    setQuery("");
    setResults(null);
    setError(null);
    applySearch("");
  };

  const trimmedQuery = query.trim();
  const totalResults = results
    ? results.posts.length +
      results.members.length +
      results.jobs.length +
      results.organizations.length +
      results.startups.length
    : 0;
  const showDropdown = open && trimmedQuery.length >= 2;
  const filterFeedHref = `/?tab=home&q=${encodeURIComponent(trimmedQuery)}`;

  return (
    <div ref={containerRef} className="relative">
      <form
        onSubmit={handleSubmit}
        className="relative flex items-center"
        role="search"
      >
        <Search className="w-4 h-4 text-gray-400 absolute left-3 pointer-events-none" />
        <Input
          type="search"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder="Search Nexivra..."
          aria-label="Search posts, members, jobs, organizations, and startups"
          aria-expanded={showDropdown}
          aria-controls="global-search-results"
          className="bg-[#EDF3F8] w-44 xl:w-56 2xl:w-64 rounded-lg border-none pl-9 pr-8 h-9 text-sm"
        />
        {query && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear search"
            className="absolute right-2.5 text-gray-400 hover:text-gray-700"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </form>

      {showDropdown && (
        <div
          id="global-search-results"
          role="region"
          aria-label="Global search results"
          className="absolute left-0 top-11 z-50 w-80 sm:w-96 max-h-[70vh] overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl"
        >
          {loading && (
            <div className="flex items-center gap-2 px-4 py-3 text-xs text-slate-500">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-500" />
              <span>Searching Nexivra…</span>
            </div>
          )}

          {!loading && error && (
            <div className="px-4 py-3 text-xs text-amber-700 bg-amber-50/70">
              {error}
            </div>
          )}

          {!loading && !error && results && totalResults === 0 && (
            <div className="px-4 py-4 text-xs text-slate-500">
              No matches found for{" "}
              <span className="font-semibold text-slate-700">
                &ldquo;{trimmedQuery}&rdquo;
              </span>
              .
            </div>
          )}

          {!loading && !error && results && totalResults > 0 && (
            <div className="divide-y divide-slate-100">
              {results.posts.length > 0 && (
                <div className="p-2">
                  <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <MessageSquare className="h-3 w-3" /> Posts
                  </p>
                  {results.posts.map((post) => (
                    <Link
                      key={post._id}
                      href={filterFeedHref}
                      onClick={() => setOpen(false)}
                      className="block rounded-lg px-2 py-1.5 hover:bg-slate-50"
                    >
                      <p className="text-xs font-medium text-slate-800 line-clamp-1">
                        {post.description}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {post.user.firstName} {post.user.lastName}
                      </p>
                    </Link>
                  ))}
                </div>
              )}

              {results.members.length > 0 && (
                <div className="p-2">
                  <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Users className="h-3 w-3" /> Members
                  </p>
                  {results.members.map((member) => (
                    <Link
                      key={member.userId}
                      href="/?tab=directory"
                      onClick={() => setOpen(false)}
                      className="block rounded-lg px-2 py-1.5 hover:bg-slate-50"
                    >
                      <p className="text-xs font-medium text-slate-800">
                        {member.firstName} {member.lastName}
                      </p>
                      {(member.headline || member.company) && (
                        <p className="text-[11px] text-slate-500 line-clamp-1">
                          {member.headline || member.company}
                        </p>
                      )}
                    </Link>
                  ))}
                </div>
              )}

              {results.jobs.length > 0 && (
                <div className="p-2">
                  <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <BriefcaseBusiness className="h-3 w-3" /> Jobs
                  </p>
                  {results.jobs.map((job) => (
                    <Link
                      key={job.id}
                      href="/?tab=jobs"
                      onClick={() => setOpen(false)}
                      className="block rounded-lg px-2 py-1.5 hover:bg-slate-50"
                    >
                      <p className="text-xs font-medium text-slate-800 line-clamp-1">
                        {job.title}
                      </p>
                      <p className="text-[11px] text-slate-500 line-clamp-1">
                        {job.company} · {job.location}
                      </p>
                    </Link>
                  ))}
                </div>
              )}

              {results.organizations.length > 0 && (
                <div className="p-2">
                  <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Building2 className="h-3 w-3" /> Organizations
                  </p>
                  {results.organizations.map((org) => (
                    <Link
                      key={org.id}
                      href="/?tab=business"
                      onClick={() => setOpen(false)}
                      className="block rounded-lg px-2 py-1.5 hover:bg-slate-50"
                    >
                      <p className="text-xs font-medium text-slate-800 line-clamp-1">
                        {org.name}
                      </p>
                      {(org.industry || org.location) && (
                        <p className="text-[11px] text-slate-500 line-clamp-1">
                          {[org.industry, org.location]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      )}
                    </Link>
                  ))}
                </div>
              )}

              {results.startups.length > 0 && (
                <div className="p-2">
                  <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Rocket className="h-3 w-3" /> Startups
                  </p>
                  {results.startups.map((startup) => (
                    <Link
                      key={startup.id}
                      href="/?tab=startup"
                      onClick={() => setOpen(false)}
                      className="block rounded-lg px-2 py-1.5 hover:bg-slate-50"
                    >
                      <p className="text-xs font-medium text-slate-800 line-clamp-1">
                        {startup.name}
                      </p>
                      <p className="text-[11px] text-slate-500 line-clamp-1">
                        {startup.category} · {startup.stage}
                      </p>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="border-t border-slate-100 bg-slate-50/70 px-3 py-2">
            <Link
              href={filterFeedHref}
              onClick={() => setOpen(false)}
              className="block text-xs font-semibold text-indigo-600 hover:text-indigo-700 hover:underline truncate"
            >
              Filter feed posts for &ldquo;{trimmedQuery}&rdquo;
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

const SearchInput = () => {
  return (
    <Suspense
      fallback={
        <div className="bg-[#EDF3F8] w-44 xl:w-56 2xl:w-64 h-9 rounded-lg animate-pulse" />
      }
    >
      <SearchInputContent />
    </Suspense>
  );
};

export default SearchInput;
