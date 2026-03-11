import React from "react";
import Comment from "./Comment";
import type { PostDTO } from "@/types/domain";

const Comments = ({ post }: { post: PostDTO }) => {
  if (!post.comments || post.comments.length === 0) {
    return (
      <p className="text-xs text-gray-400 text-center py-2">
        No comments yet. Start the discussion.
      </p>
    );
  }

  return (
    <div className="space-y-2.5 pt-1">
      {post.comments.map((comment) => (
        <Comment key={comment._id} comment={comment} />
      ))}
    </div>
  );
};

export default Comments;
