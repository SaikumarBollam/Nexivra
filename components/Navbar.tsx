import React from "react";
import Link from "next/link";
import SearchInput from "./SearchInput";
import NavItems from "./NavItems";
import { AuthControls } from "./auth/AuthControls";
import { NotificationsMenu } from "./NotificationsMenu";
import Logo from "./Logo";

const Navbar = () => {
  return (
    <header className="fixed w-full bg-white z-50 shadow-sm border-b border-gray-100">
      <div className="flex items-center max-w-6xl justify-between h-14 mx-auto px-3 gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link href="/?tab=home" className="flex items-center gap-2 flex-shrink-0">
            <Logo className="w-8 h-8" />
            <div className="flex flex-col">
              <span className="font-bold text-base tracking-tight text-gray-900 leading-none">
                Nexi<span className="text-indigo-600 font-extrabold">vra</span>
              </span>
              <span className="text-[9px] text-indigo-500 font-medium tracking-wide mt-0.5 hidden sm:block">
                Professional Network
              </span>
            </div>
          </Link>
          <div className="lg:block hidden ml-1">
            <SearchInput />
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <div className="md:block hidden">
            <NavItems />
          </div>
          <NotificationsMenu />
          <div className="flex-shrink-0">
            <AuthControls />
          </div>
        </div>
      </div>
      {/* Responsive mobile tab bar */}
      <div className="md:hidden block">
        <NavItems mobile />
      </div>
    </header>
  );
};

export default Navbar;
