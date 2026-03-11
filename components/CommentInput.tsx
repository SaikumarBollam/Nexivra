"use client";

import React, { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import ProfilePhoto from "./shared/ProfilePhoto";
import { useCurrentSession } from "@/components/auth/AuthProvider";
import { Input } from "./ui/input";
import { Button } from "./ui/button";
import { createCommentAction } from "@/lib/serveractions";

const CommentInput = ({ postId }: { postId: string }) => {
  const { user, isSignedIn } = useCurrentSession();
  const [text, setText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn || !user) {
      toast.error("Please sign in to comment.");
      return;
    }

    const trimmed = text.trim();
    if (!trimmed) {
      toast.error("Comment cannot be empty.");
      return;
    }

    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.set("inputText", trimmed);
      const result = await createCommentAction(postId, formData);
      if (!result.success) {
        toast.error(result.error || "Could not post comment.");
        return;
      }
      setText("");
      toast.success("Comment added.");
    } catch {
      toast.error("Something went wrong while posting your comment.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <div className="flex items-center gap-2">
        <ProfilePhoto src={user?.profilePhoto || "/default-avator.png"} className="h-8 w-8" />
        <Input
          type="text"
          name="inputText"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={1000}
          placeholder={isSignedIn ? "Add a comment..." : "Sign in to comment"}
          className="rounded-full bg-white text-xs h-9"
          disabled={isSubmitting || !isSignedIn}
        />
        <Button
          type="submit"
          variant="outline"
          size="sm"
          className="rounded-full h-9 text-xs"
          disabled={isSubmitting || !isSignedIn || !text.trim()}
        >
          {isSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Send"}
        </Button>
      </div>
    </form>
  );
};

export default CommentInput;
