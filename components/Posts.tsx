"use client";

import React, { useEffect, useState } from "react";
import { Loader2, MessageSquare } from "lucide-react";
import { toast } from "sonner";
import Post from "./Post";
import { Button } from "./ui/button";
import type { PaginatedResult, PostDTO } from "@/types/domain";

interface PostsProps {
  initialPosts: PostDTO[];
  initialNextCursor: string | null;
  initialHasMore: boolean;
  searchQuery?: string;
}

const Posts = ({
  initialPosts,
  initialNextCursor,
  initialHasMore,
  searchQuery,
}: PostsProps) => {
  const [posts, setPosts] = useState<PostDTO[]>(initialPosts);
  const [nextCursor, setNextCursor] = useState<string | null>(initialNextCursor);
  const [hasMore, setHasMore] = useState<boolean>(initialHasMore);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    setPosts(initialPosts);
    setNextCursor(initialNextCursor);
    setHasMore(initialHasMore);
  }, [initialPosts, initialNextCursor, initialHasMore]);

  const handleLoadMore = async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const params = new URLSearchParams({
        limit: "15",
        cursor: nextCursor,
      });
      if (searchQuery) {
        params.set("q", searchQuery);
      }
      const res = await fetch(`/api/posts?${params.toString()}`);
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        toast.error(body?.error?.message || "Failed to load more posts.");
        return;
      }
      const page = (await res.json()) as PaginatedResult<PostDTO>;
      setPosts((prev) => {
        const seen = new Set(prev.map((p) => p._id));
        const unique = page.items.filter((p) => !seen.has(p._id));
        return [...prev, ...unique];
      });
      setNextCursor(page.nextCursor);
      setHasMore(page.hasMore);
    } catch {
      toast.error("Network error while loading more posts.");
    } finally {
      setLoadingMore(false);
    }
  };

  if (!posts || posts.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-10 text-center text-gray-500 shadow-sm">
        <MessageSquare className="w-8 h-8 mx-auto text-gray-300 mb-2" />
        <p className="text-sm font-semibold text-gray-700">
          {searchQuery ? "No matching posts found" : "No posts yet"}
        </p>
        <p className="text-xs text-gray-400 mt-1">
          {searchQuery
            ? "Try adjusting your search keywords or clear the filter."
            : "Be the first member to share an update with the Nexivra community."}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {posts.map((post) => (
        <Post key={post._id} post={post} />
      ))}

      {hasMore && nextCursor && (
        <div className="flex justify-center pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={handleLoadMore}
            disabled={loadingMore}
            className="rounded-full text-xs px-6 bg-white"
          >
            {loadingMore && <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />}
            Load More Posts
          </Button>
        </div>
      )}
    </div>
  );
};

export default Posts;
