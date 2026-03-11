import Image from "next/image";
import React from "react";
import type { PostDTO } from "@/types/domain";

const PostContent = ({ post }: { post: PostDTO }) => {
  return (
    <div className="mb-2">
      <p className="mb-3 px-4 text-sm text-gray-800 whitespace-pre-wrap leading-relaxed break-words">
        {post.description}
      </p>
      {post.imageUrl && (
        <Image
          src={post.imageUrl}
          width={640}
          height={480}
          alt="Post attachment"
          className="w-full max-h-[520px] object-cover mx-auto bg-gray-50"
        />
      )}
    </div>
  );
};

export default PostContent;
