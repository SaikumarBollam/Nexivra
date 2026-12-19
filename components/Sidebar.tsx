import Image from "next/image";
import React from "react";
import Link from "next/link";
import ProfilePhoto from "./shared/ProfilePhoto";
import type { AuthenticatedUser } from "@/types/domain";

interface SidebarProps {
  user: AuthenticatedUser | null;
  userPostsCount: number;
  totalLikesReceived: number;
  totalFeedPosts: number;
}

const Sidebar = ({
  user,
  userPostsCount,
  totalLikesReceived,
  totalFeedPosts,
}: SidebarProps) => {
  return (
    <aside className="hidden md:block w-full h-fit border border-gray-200 bg-white rounded-xl shadow-sm overflow-hidden">
      <div className="flex relative flex-col items-center">
        <div className="w-full h-14 overflow-hidden relative">
          <Image
            src="/banner.jpg"
            alt="Profile banner"
            width={240}
            height={60}
            className="w-full h-full object-cover"
          />
        </div>

        <div className="absolute top-6 flex justify-center w-full">
          <div className="ring-4 ring-white rounded-full overflow-hidden shadow-md bg-white">
            <ProfilePhoto
              src={user?.profilePhoto || "/default-avator.png"}
              className="h-16 w-16"
            />
          </div>
        </div>

        <div className="w-full border-b border-gray-100 text-center pb-4 pt-12 px-4">
          {user ? (
            <Link
              href="/?tab=profile"
              className="font-bold text-gray-900 hover:text-indigo-600 hover:underline text-sm transition-colors"
            >
              {user.firstName} {user.lastName}
            </Link>
          ) : (
            <h1 className="font-bold text-gray-900 text-sm">Guest Visitor</h1>
          )}
          <p className="text-[11px] text-gray-500 mt-0.5">
            {user ? `@${user.username || user.firstName.toLowerCase()}` : "Sign in to contribute"}
          </p>
          {user && (
            <span className="inline-block mt-2 text-[10px] font-semibold uppercase tracking-wider bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-full">
              {user.role.replace("_", " ")}
            </span>
          )}
        </div>
      </div>

      <div className="text-xs py-2 divide-y divide-gray-50">
        {user ? (
          <>
            <div className="w-full flex justify-between items-center px-4 py-2.5">
              <p className="text-gray-500 font-medium">Your Posts</p>
              <p className="text-indigo-600 font-bold">{userPostsCount}</p>
            </div>
            <div className="w-full flex justify-between items-center px-4 py-2.5">
              <p className="text-gray-500 font-medium">Likes Received</p>
              <p className="text-indigo-600 font-bold">{totalLikesReceived}</p>
            </div>
            <Link
              href="/?tab=profile"
              className="block px-4 py-2.5 text-center font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
            >
              Edit Profile
            </Link>
          </>
        ) : (
          <div className="w-full flex justify-between items-center px-4 py-2.5">
            <p className="text-gray-500 font-medium">Visible Feed Posts</p>
            <p className="text-indigo-600 font-bold">{totalFeedPosts}</p>
          </div>
        )}
        <Link
          href="/?tab=performance"
          className="block px-4 py-2.5 text-center font-semibold text-indigo-600 hover:bg-indigo-50/60 transition-colors"
        >
          View Live System Metrics
        </Link>
      </div>
    </aside>
  );
};

export default Sidebar;
