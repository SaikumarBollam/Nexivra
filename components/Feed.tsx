import React from "react";
import Link from "next/link";
import PostInput from "./PostInput";
import Posts from "./Posts";
import type { AuthenticatedUser, PostDTO } from "@/types/domain";
import { Database, X } from "lucide-react";

interface FeedProps {
  user: AuthenticatedUser | null;
  posts: PostDTO[];
  nextCursor: string | null;
  hasMore: boolean;
  searchQuery?: string;
  databaseConfigured: boolean;
}

const Feed = ({
  user,
  posts,
  nextCursor,
  hasMore,
  searchQuery,
  databaseConfigured,
}: FeedProps) => {
  return (
    <div className="flex-1 space-y-3">
      <PostInput user={user} />

      {!databaseConfigured && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-xs text-amber-900 flex items-start gap-2.5">
          <Database className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
          <div>
            <p className="font-semibold">Database not configured</p>
            <p className="mt-0.5 text-amber-800">
              Set <code className="font-mono bg-amber-100 px-1 rounded">DATABASE_URL</code> and run{" "}
              <code className="font-mono bg-amber-100 px-1 rounded">npm run db:migrate</code> to load and persist live posts.
            </p>
          </div>
        </div>
      )}

      {searchQuery && (
        <div className="bg-white border border-gray-200 rounded-lg px-4 py-2.5 flex items-center justify-between text-xs text-gray-600">
          <span>
            Showing results for <strong className="text-gray-900">&ldquo;{searchQuery}&rdquo;</strong> ({posts.length})
          </span>
          <Link
            href="/?tab=home"
            className="text-indigo-600 hover:underline font-semibold flex items-center gap-1"
          >
            <X className="w-3.5 h-3.5" />
            Clear
          </Link>
        </div>
      )}

      <Posts
        initialPosts={posts}
        initialNextCursor={nextCursor}
        initialHasMore={hasMore}
        searchQuery={searchQuery}
      />
    </div>
  );
};

export default Feed;
