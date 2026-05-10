"use client";

import React, { createContext, useContext, useMemo } from "react";
import { ClerkProvider, useUser } from "@clerk/nextjs";
import type { UserSummaryDTO } from "@/types/domain";

export interface SessionState {
  isConfigured: boolean;
  isLoaded: boolean;
  isSignedIn: boolean;
  user: UserSummaryDTO | null;
}

const unconfiguredSession: SessionState = {
  isConfigured: false,
  isLoaded: true,
  isSignedIn: false,
  user: null,
};

const SessionContext = createContext<SessionState>(unconfiguredSession);

function ClerkSessionBridge({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn, user } = useUser();

  const value = useMemo<SessionState>(() => {
    if (!isLoaded) {
      return {
        isConfigured: true,
        isLoaded: false,
        isSignedIn: false,
        user: null,
      };
    }

    if (!isSignedIn || !user) {
      return {
        isConfigured: true,
        isLoaded: true,
        isSignedIn: false,
        user: null,
      };
    }

    return {
      isConfigured: true,
      isLoaded: true,
      isSignedIn: true,
      user: {
        userId: user.id,
        firstName: user.firstName || "Nexivra",
        lastName: user.lastName || "Member",
        username: user.username || undefined,
        profilePhoto: user.imageUrl || "/default-avator.png",
      },
    };
  }, [isLoaded, isSignedIn, user]);

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

const hasClerkPublishableKey = Boolean(
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  if (!hasClerkPublishableKey) {
    return (
      <SessionContext.Provider value={unconfiguredSession}>
        {children}
      </SessionContext.Provider>
    );
  }

  return (
    <ClerkProvider afterSignOutUrl="/">
      <ClerkSessionBridge>{children}</ClerkSessionBridge>
    </ClerkProvider>
  );
}

export function useCurrentSession(): SessionState {
  return useContext(SessionContext);
}
