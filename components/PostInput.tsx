"use client";

import React, { useState } from "react";
import { toast } from "sonner";
import ProfilePhoto from "./shared/ProfilePhoto";
import { Input } from "./ui/input";
import { PostDialog } from "./PostDialog";
import type { AuthenticatedUser } from "@/types/domain";

const PostInput = ({ user }: { user: AuthenticatedUser | null }) => {
  const [open, setOpen] = useState(false);

  const inputHandler = () => {
    if (!user) {
      toast.error("Please sign in to create a post.");
      return;
    }
    setOpen(true);
  };

  return (
    <div className="bg-white p-4 border border-gray-200 rounded-xl shadow-sm">
      <div className="flex items-center gap-3">
        <ProfilePhoto src={user?.profilePhoto || "/default-avator.png"} />
        <Input
          type="text"
          readOnly
          placeholder={
            user ? "Share an update, opportunity, or insight..." : "Sign in to start a post"
          }
          aria-label="Start a post"
          className="rounded-full hover:bg-gray-100 h-11 cursor-pointer bg-gray-50 border-gray-200"
          onClick={inputHandler}
        />
        {user && (
          <PostDialog
            setOpen={setOpen}
            open={open}
            src={user.profilePhoto}
            fullName={`${user.firstName} ${user.lastName}`}
          />
        )}
      </div>
    </div>
  );
};

export default PostInput;
