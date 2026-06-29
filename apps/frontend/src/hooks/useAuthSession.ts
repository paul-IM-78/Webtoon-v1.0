"use client";

import { useEffect, useState } from "react";
import {
  getAuthChangeEventName,
  getAuthSession,
  type AuthSession,
} from "@/lib/auth";

export function useAuthSession() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const syncSession = () => {
      setSession(getAuthSession());
      setIsReady(true);
    };

    syncSession();
    window.addEventListener(getAuthChangeEventName(), syncSession);
    window.addEventListener("storage", syncSession);

    return () => {
      window.removeEventListener(getAuthChangeEventName(), syncSession);
      window.removeEventListener("storage", syncSession);
    };
  }, []);

  return {
    session,
    isReady,
    isAuthenticated: Boolean(session),
    role: session?.user.role ?? null,
  };
}
