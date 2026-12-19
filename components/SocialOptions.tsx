"use client";

import React, { useEffect, useState } from "react";
import { MessageCircleMore, Share2, ThumbsUp, Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "./ui/button";
import { useCurrentSession } from "@/components/auth/AuthProvider";
import CommentInput from "./CommentInput";
import Comments from "./Comments";
import type { PostDTO } from "@/types/domain";

const SocialOptions = ({ post }: { post: PostDTO }) => {
  const { user, isSignedIn } = useCurrentSession();
  const [likes, setLikes] = useState<string[]>(post.likes ?? []);
  const [liked, setLiked] = useState<boolean>(false);
  const [isUpdatingLike, setIsUpdatingLike] = useState(false);
  const [commentOpen, setCommentOpen] = useState(false);

  useEffect(() => {
    setLikes(post.likes ?? []);
  }, [post.likes]);

  useEffect(() => {
    setLiked(Boolean(user && likes.includes(user.userId)));
  }, [user, likes]);

  const likeOrDislikeHandler = async () => {
    if (!isSignedIn || !user) {
      toast.error("Please sign in to react to posts.");
      return;
    }
    if (isUpdatingLike) return;

    const prevLiked = liked;
    const prevLikes = likes;
    const optimisticLikes = prevLiked
      ? likes.filter((id) => id !== user.userId)
      : [...likes, user.userId];

    setLiked(!prevLiked);
    setLikes(optimisticLikes);
    setIsUpdatingLike(true);

    try {
      const endpoint = `/api/posts/${encodeURIComponent(post._id)}/${prevLiked ? "dislike" : "like"}`;
      const res = await fetch(endpoint, { method: "POST" });

      if (!res.ok) {
        const body = await res.json().catch(() => null);
        setLiked(prevLiked);
        setLikes(prevLikes);
        toast.error(body?.error?.message || "Failed to update reaction.");
        return;
      }

      const data = await res.json();
      if (Array.isArray(data?.likes)) {
        setLikes(data.likes);
        setLiked(data.likes.includes(user.userId));
      }
    } catch {
      setLiked(prevLiked);
      setLikes(prevLikes);
      toast.error("Network error while updating reaction.");
    } finally {
      setIsUpdatingLike(false);
    }
  };

  const copyPostLink = async () => {
    try {
      const url = `${window.location.origin}/?tab=home#post-${post._id}`;
      await navigator.clipboard.writeText(url);
      toast.success("Post link copied to clipboard.");
    } catch {
      toast.error("Could not copy link. Please copy the URL from your browser.");
    }
  };

  const commentCount = post.comments?.length ?? 0;

  return (
    <div>
      {(likes.length > 0 || commentCount > 0) && (
        <div className="text-xs mx-4 py-2 flex items-center justify-between border-b border-gray-100 text-gray-500">
          <span>{likes.length > 0 ? `${likes.length} ${likes.length === 1 ? "like" : "likes"}` : ""}</span>
          {commentCount > 0 && (
            <button
              type="button"
              onClick={() => setCommentOpen((open) => !open)}
              className="hover:text-indigo-600 hover:underline cursor-pointer"
            >
              {commentCount} {commentCount === 1 ? "comment" : "comments"}
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-4 gap-1 px-2 py-1 border-t border-gray-50">
        <Button
          type="button"
          onClick={likeOrDislikeHandler}
          disabled={isUpdatingLike}
          variant="ghost"
          aria-pressed={liked}
          aria-label={liked ? "Unlike post" : "Like post"}
          className="flex items-center gap-1.5 rounded-lg text-gray-600 hover:text-gray-900 text-xs"
        >
          <ThumbsUp className={`w-4 h-4 ${liked ? "fill-indigo-600 text-indigo-600" : ""}`} />
          <span className={liked ? "text-indigo-600 font-semibold" : ""}>Like</span>
        </Button>

        <Button
          type="button"
          onClick={() => setCommentOpen((open) => !open)}
          variant="ghost"
          aria-expanded={commentOpen}
          aria-label="Toggle comments"
          className="flex items-center gap-1.5 rounded-lg text-gray-600 hover:text-gray-900 text-xs"
        >
          <MessageCircleMore className="w-4 h-4" />
          <span>Comment</span>
        </Button>

        <Button
          type="button"
          onClick={copyPostLink}
          variant="ghost"
          aria-label="Copy link to post"
          className="flex items-center gap-1.5 rounded-lg text-gray-600 hover:text-gray-900 text-xs"
        >
          <Copy className="w-4 h-4" />
          <span>Copy Link</span>
        </Button>

        <Button
          type="button"
          onClick={async () => {
            const url = `${window.location.origin}/?tab=home#post-${post._id}`;
            if (typeof navigator.share === "function") {
              try {
                await navigator.share({
                  title: `Post by ${post.user.firstName} ${post.user.lastName} on Nexivra`,
                  text: post.description.slice(0, 140),
                  url,
                });
                return;
              } catch {
                // Fall back to clipboard copy on cancel/unsupported
              }
            }
            await copyPostLink();
          }}
          variant="ghost"
          aria-label="Share post"
          className="flex items-center gap-1.5 rounded-lg text-gray-600 hover:text-gray-900 text-xs"
        >
          <Share2 className="w-4 h-4" />
          <span>Share</span>
        </Button>
      </div>

      {commentOpen && (
        <div className="p-4 bg-gray-50/50 border-t border-gray-100 space-y-3">
          <CommentInput postId={post._id} />
          <Comments post={post} />
        </div>
      )}
    </div>
  );
};

export default SocialOptions;
