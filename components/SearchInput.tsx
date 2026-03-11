"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";
import { Input } from "./ui/input";

function SearchInputContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialQuery = searchParams?.get("q") ?? "";
  const [query, setQuery] = useState(initialQuery);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  const applySearch = (nextQuery: string) => {
    const params = new URLSearchParams(searchParams?.toString() ?? "");
    const trimmed = nextQuery.trim();
    if (trimmed) {
      params.set("q", trimmed);
    } else {
      params.delete("q");
    }
    if (!params.get("tab")) {
      params.set("tab", "home");
    }
    router.push(`/?${params.toString()}`);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    applySearch(query);
  };

  const handleClear = () => {
    setQuery("");
    applySearch("");
  };

  return (
    <form onSubmit={handleSubmit} className="relative flex items-center" role="search">
      <Search className="w-4 h-4 text-gray-400 absolute left-3 pointer-events-none" />
      <Input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search posts & members..."
        aria-label="Search posts and members"
        className="bg-[#EDF3F8] w-64 lg:w-72 rounded-lg border-none pl-9 pr-8 h-9 text-sm"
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
  );
}

const SearchInput = () => {
  return (
    <Suspense
      fallback={
        <div className="bg-[#EDF3F8] w-64 lg:w-72 h-9 rounded-lg animate-pulse" />
      }
    >
      <SearchInputContent />
    </Suspense>
  );
};

export default SearchInput;
