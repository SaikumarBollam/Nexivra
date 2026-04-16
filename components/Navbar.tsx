import React from "react";
import Link from "next/link";
import SearchInput from "./SearchInput";
import NavItems from "./NavItems";
import { AuthControls } from "./auth/AuthControls";
import { NotificationsMenu } from "./NotificationsMenu";
import Logo from "./Logo";

const Navbar = () => {
  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-slate-200/80 bg-white/90 shadow-sm shadow-slate-900/[0.02] backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-3 px-3 sm:px-5 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <Link href="/?tab=home" aria-label="Nexivra home" className="flex shrink-0 items-center gap-2">
            <Logo className="h-8 w-8" />
            <span className="text-base font-bold tracking-tight text-slate-900">
              Nexi<span className="font-extrabold text-indigo-600">vra</span>
            </span>
          </Link>
          <div className="hidden min-w-0 lg:block">
            <SearchInput />
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <div className="hidden md:block"><NavItems /></div>
          <NotificationsMenu />
          <AuthControls />
        </div>
      </div>
      <div className="border-t border-slate-100/90 bg-white/95 md:hidden">
        <NavItems mobile />
      </div>
    </header>
  );
};

export default Navbar;
