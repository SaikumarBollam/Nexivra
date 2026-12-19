"use client";

import React from "react";
import { SignedIn, SignedOut, SignInButton, UserButton } from "@clerk/nextjs";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useCurrentSession } from "@/components/auth/AuthProvider";

export function AuthControls() {
  const { isConfigured } = useCurrentSession();

  if (!isConfigured) {
    return (
      <Button
        type="button"
        variant="secondary"
        size="sm"
        className="rounded-full text-xs"
        onClick={() =>
          toast.info(
            "Authentication is not configured yet. Set NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY and CLERK_SECRET_KEY."
          )
        }
      >
        Auth Not Configured
      </Button>
    );
  }

  return (
    <>
      <SignedIn>
        <UserButton afterSignOutUrl="/" />
      </SignedIn>
      <SignedOut>
        <SignInButton mode="modal">
          <Button className="rounded-full" variant="secondary" size="sm">
            Sign In
          </Button>
        </SignInButton>
      </SignedOut>
    </>
  );
}
