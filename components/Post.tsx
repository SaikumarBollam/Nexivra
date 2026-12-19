"use client";

import React, { useState } from "react";
import { Loader2, Trash2 } from "lucide-react";
import ReactTimeago from "react-timeago";
import { toast } from "sonner";
import ProfilePhoto from "./shared/ProfilePhoto";
import { useCurrentSession } from "@/components/auth/AuthProvider";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import PostContent from "./PostContent";
import SocialOptions from "./SocialOptions";
import { deletePostAction } from "@/lib/serveractions";
import type { PostDTO } from "@/types/domain";

const Post = ({ post }: { post: PostDTO }) => {
  const { user } = useCurrentSession();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const fullName = `${post.user.firstName} ${post.user.lastName}`;
  const authorHandle =
    post.user.username ||
    `${post.user.firstName}${post.user.lastName}`.toLowerCase().replace(/\s+/g, "");
  const isOwner = Boolean(user && user.userId === post.user.userId);

  const handleDelete = async () => {
    if (!confirmingDelete) {
      setConfirmingDelete(true);
      return;
    }

    setIsDeleting(true);
    try {
      const result = await deletePostAction(post._id);
      if (!result.success) {
        toast.error(result.error || "Unable to delete post.");
        setConfirmingDelete(false);
        return;
      }
      toast.success("Post deleted.");
    } catch {
      toast.error("Failed to delete post.");
      setConfirmingDelete(false);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <article
      id={`post-${post._id}`}
      className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden"
    >
      <div className="flex gap-3 p-4 items-start">
        <ProfilePhoto src={post.user.profilePhoto || "/default-avator.png"} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-sm font-bold text-gray-900 truncate">{fullName}</h2>
            {isOwner && (
              <Badge variant="secondary" className="text-[10px] py-0 px-1.5">
                You
              </Badge>
            )}
          </div>
          <p className="text-xs text-gray-500 truncate">@{authorHandle}</p>
          <p className="text-[11px] text-gray-400">
            <ReactTimeago date={new Date(post.createdAt)} />
          </p>
        </div>

        {isOwner && (
          <div className="flex items-center gap-1.5">
            {confirmingDelete && !isDeleting && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-xs h-8 px-2"
                onClick={() => setConfirmingDelete(false)}
              >
                Cancel
              </Button>
            )}
            <Button
              type="button"
              onClick={handleDelete}
              disabled={isDeleting}
              size={confirmingDelete ? "sm" : "icon"}
              className={confirmingDelete ? "h-8 text-xs" : "rounded-full h-8 w-8"}
              variant={confirmingDelete ? "destructive" : "outline"}
              aria-label={confirmingDelete ? "Confirm delete post" : "Delete post"}
            >
              {isDeleting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : confirmingDelete ? (
                "Confirm Delete"
              ) : (
                <Trash2 className="w-4 h-4" />
              )}
            </Button>
          </div>
        )}
      </div>

      <PostContent post={post} />
      <SocialOptions post={post} />
    </article>
  );
};

export default Post;
