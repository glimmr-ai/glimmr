"use client"

import { useEffect, useState, useCallback } from 'react';

type UserProfile = {
  id?: string;
  email?: string;
  name?: string;
  role?: string;
  preferences?: any;
  stats?: any;
  createdAt?: string;
};

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001';
import { getToken, getAuthHeaders } from './api';

let singleton: { profile: UserProfile | null } = { profile: null };

// Event-based auth state change notification
const AUTH_CHANGE_EVENT = 'glimmr:auth-change';

export function notifyAuthChange() {
  singleton.profile = null; // Invalidate cache
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
  }
}

export function useProfile() {
  const [profile, setProfile] = useState<UserProfile | null>(singleton.profile || null);
  const [loading, setLoading] = useState<boolean>(!singleton.profile);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);

    const token = typeof window !== 'undefined' ? getToken() : null;
    if (!token) {
      setProfile(null);
      singleton.profile = null;
      setLoading(false);
      return;
    }

    try {
      // Quick auth check
      let authData: any = null;
      try {
        const authResp = await fetch(`${API_URL}/api/auth/me`, {
          headers: getAuthHeaders()
        });
        if (authResp.ok) authData = await authResp.json();
      } catch (e) {
        // ignore
      }

      // Hydrate full profile
      try {
        const profileResp = await fetch(`${API_URL}/api/user/profile`, {
          headers: getAuthHeaders()
        });

        if (profileResp.ok) {
          const data = await profileResp.json();
          const u = data.data?.user || (authData?.data?.user ?? null);
          setProfile(u);
          singleton.profile = u;
          try { localStorage.setItem('user', JSON.stringify(u)); } catch (e) {}
          setLoading(false);
          return;
        }
      } catch (e) {
        // fallback to authData
      }

      if (authData?.data?.user) {
        setProfile(authData.data.user);
        singleton.profile = authData.data.user;
        try { localStorage.setItem('user', JSON.stringify(authData.data.user)); } catch (e) {}
      } else {
        setProfile(null);
        singleton.profile = null;
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load profile');
      setProfile(null);
      singleton.profile = null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Listen for auth state changes (login/logout from other components)
    const handleAuthChange = () => {
      load();
    };
    window.addEventListener(AUTH_CHANGE_EVENT, handleAuthChange);
    return () => window.removeEventListener(AUTH_CHANGE_EVENT, handleAuthChange);
  }, [load]);

  useEffect(() => {
    // If we already have a cached profile in singleton, use it
    if (singleton.profile) {
      setProfile(singleton.profile);
      setLoading(false);

      // If cached profile lacks role (old cache), refresh to hydrate admin flag
      if (!singleton.profile.role) {
        load();
      }
      return;
    }

    load();
  }, [load]);

  const refresh = useCallback(async () => {
    await load();
  }, [load]);

  const isAuthenticated = !!profile;

  return { profile, loading, error, refresh, isAuthenticated };
}
