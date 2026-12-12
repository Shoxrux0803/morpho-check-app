import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from 'react';
import api from '../services/api';
import { set, del } from 'idb-keyval';
import { AUTH_SESSION_KEY } from '../services/offlineQueue';
import {
  cacheAuthProfile,
  clearAuthProfile,
  readAuthProfile,
} from '../utils/authProfileCache';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [justLoggedIn, setJustLoggedIn] = useState(false);
  const [sessionUnavailable, setSessionUnavailable] = useState(false);
  const authGeneration = useRef(0);
  const currentSession = useRef(null);

  const logout = useCallback(() => {
    authGeneration.current += 1;
    currentSession.current = null;
    localStorage.removeItem('token');
    localStorage.removeItem('access_token');
    localStorage.removeItem('user_role');
    localStorage.removeItem('ADMIN_TOKEN');
    clearAuthProfile();
    del('auth_token').catch(console.error);
    del(AUTH_SESSION_KEY).catch(console.error);
    del('active_measurement_queue_key').catch(console.error);
    setUser(null);
    setLoading(false);
    setJustLoggedIn(false);
    setSessionUnavailable(false);
  }, []);

  const login = async (credentials) => {
    const generation = ++authGeneration.current;
    try {
      const data = await api.login(credentials);
      if (generation !== authGeneration.current) return null;
      if (data.requires_verification) {
        return data;
      }
      if (data.access_token) {
        currentSession.current = null;
        setUser(null);
        clearAuthProfile();
        localStorage.setItem('token', data.access_token);
        // User profile fetch qilish orqali rolni aniqlaymiz
        const profile = await api.getUserProfile();
        if (generation !== authGeneration.current) return null;
        await set(AUTH_SESSION_KEY, {
          token: data.access_token,
          ownerId: String(profile.id),
        });
        if (generation !== authGeneration.current) return null;
        cacheAuthProfile(data.access_token, profile);
        currentSession.current = { token: data.access_token, profile };
        localStorage.setItem('user_role', profile.role);
        setUser(profile);
        setJustLoggedIn(true);
        setSessionUnavailable(false);
        return profile;
      }
      throw new Error("Token topilmadi. Backend javobi noto'g'ri formatda.");
    } catch (err) {
      if (generation !== authGeneration.current) return null;
      // A connection failure after login must not discard a newly issued token.
      if (err.status === 401) logout();
      else setSessionUnavailable(Boolean(localStorage.getItem('token')));
      // Network xatosi yoki proxy xatosini aniqroq ko'rsatish
      if (err.message && err.message.includes('Failed to fetch')) {
        throw new Error(
          "Backend serverga ulanib bo'lmadi. Backend ishlaayotganini tekshiring (port 8000)."
        );
      }
      throw err;
    }
  };

  const completeLoginTransition = useCallback(() => {
    setJustLoggedIn(false);
  }, []);

  const refreshUser = useCallback(async () => {
    const token = localStorage.getItem('token');
    const generation = authGeneration.current;
    const profile = await api.getUserProfile();
    if (
      token !== localStorage.getItem('token') ||
      generation !== authGeneration.current
    )
      return null;
    await set(AUTH_SESSION_KEY, {
      token,
      ownerId: String(profile.id),
    });
    if (
      token !== localStorage.getItem('token') ||
      generation !== authGeneration.current
    )
      return null;
    cacheAuthProfile(token, profile);
    currentSession.current = { token, profile };
    localStorage.setItem('user_role', profile.role);
    setUser(profile);
    setSessionUnavailable(false);
    return profile;
  }, []);

  const checkAuth = useCallback(async () => {
    const generation = ++authGeneration.current;
    const token = localStorage.getItem('token');
    if (!token) {
      setUser(null);
      setJustLoggedIn(false);
      setLoading(false);
      setSessionUnavailable(false);
      return;
    }

    // Drop a previous account immediately when another tab changes the token.
    setUser(
      readAuthProfile(token) ||
        (currentSession.current?.token === token
          ? currentSession.current.profile
          : null)
    );
    try {
      await refreshUser();
    } catch (err) {
      if (
        generation !== authGeneration.current ||
        token !== localStorage.getItem('token')
      )
        return;
      if (err.status === 401) logout();
      else setSessionUnavailable(true);
    } finally {
      if (generation === authGeneration.current) setLoading(false);
    }
  }, [logout, refreshUser]);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key === 'token' || event.key === null) checkAuth();
    };
    window.addEventListener('storage', handleStorage);
    window.addEventListener('online', checkAuth);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('online', checkAuth);
    };
  }, [checkAuth]);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        logout,
        isAuthenticated: !!user,
        justLoggedIn,
        completeLoginTransition,
        refreshUser,
        sessionUnavailable,
        retrySession: checkAuth,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
