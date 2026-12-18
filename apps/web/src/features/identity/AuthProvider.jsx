import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { setAuthToken, setUnauthorizedHandler } from '../../lib/apiClient.js';
import { AuthContext, ROLES } from './authContext.js';
import { fetchCurrentMember } from './identityApi.js';

export const SESSION_STORAGE_KEY = 'cowork.session';

function readStoredSession() {
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    const session = raw ? JSON.parse(raw) : null;
    return session?.token && session?.member ? session : null;
  } catch {
    return null;
  }
}

function storeSession(session) {
  try {
    if (session) {
      window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    } else {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
    }
  } catch {
    // Storage unavailable (private mode…): the session simply won't survive a reload.
  }
}

function needsProfileRefresh(member) {
  return !member?.firstName && !member?.lastName;
}

/** Keeps the logged-in member (and their JWT) for the whole app. */
export default function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const profileRefreshForToken = useRef(null);
  const [session, setSession] = useState(() => {
    const stored = readStoredSession();
    setAuthToken(stored?.token);
    return stored;
  });

  const signIn = useCallback((newSession) => {
    setAuthToken(newSession.token);
    storeSession(newSession);
    setSession(newSession);
  }, []);

  const signOut = useCallback(() => {
    setAuthToken(null);
    storeSession(null);
    setSession(null);
    profileRefreshForToken.current = null;
    queryClient.clear();
  }, [queryClient]);

  const updateMember = useCallback((memberUpdate) => {
    setSession((current) => {
      if (!current) return current;
      const next = {
        ...current,
        member: { ...current.member, ...memberUpdate },
      };
      storeSession(next);
      return next;
    });
  }, []);

  // JWT expired while the navbar still showed a session → force a clean logout.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      signOut();
    });
    return () => setUnauthorizedHandler(null);
  }, [signOut]);

  // Older sessions only stored email/role — refresh once so the menu can show the name.
  useEffect(() => {
    const token = session?.token;
    if (!token || !needsProfileRefresh(session.member)) return undefined;
    if (profileRefreshForToken.current === token) return undefined;
    profileRefreshForToken.current = token;

    let cancelled = false;
    fetchCurrentMember(token)
      .then((member) => {
        if (cancelled) return;
        const next = { token, member };
        storeSession(next);
        setSession(next);
      })
      .catch(() => {
        // Keep the stored session; a later 401 handler will sign out if needed.
      });
    return () => {
      cancelled = true;
    };
  }, [session]);

  const value = useMemo(
    () => ({
      member: session?.member ?? null,
      isAdmin: session?.member?.role === ROLES.ADMIN,
      signIn,
      signOut,
      updateMember,
    }),
    [session, signIn, signOut, updateMember],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
