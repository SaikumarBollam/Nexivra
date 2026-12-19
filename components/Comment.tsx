import React from "react";
import ReactTimeago from "react-timeago";
import ProfilePhoto from "./shared/ProfilePhoto";
import type { CommentDTO } from "@/types/domain";

const Comment = ({ comment }: { comment: CommentDTO }) => {
  const fullName = `${comment.user.firstName} ${comment.user.lastName}`;
  const handle =
    comment.user.username ||
    `${comment.user.firstName}${comment.user.lastName}`.toLowerCase().replace(/\s+/g, "");

  return (
    <div className="flex gap-2.5 items-start">
      <ProfilePhoto
        src={comment.user.profilePhoto || "/default-avator.png"}
        className="h-8 w-8 mt-0.5"
      />
      <div className="flex-1 bg-white border border-gray-200 rounded-xl px-3 py-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-gray-900 truncate">{fullName}</p>
            <p className="text-[10px] text-gray-400 truncate">@{handle}</p>
          </div>
          <p className="text-[10px] text-gray-400 flex-shrink-0">
            <ReactTimeago date={new Date(comment.createdAt)} />
          </p>
        </div>
        <p className="text-xs text-gray-700 mt-1.5 whitespace-pre-wrap break-words">
          {comment.textMessage}
        </p>
      </div>
    </div>
  );
};

export default Comment;
