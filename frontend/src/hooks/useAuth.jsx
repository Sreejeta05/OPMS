import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../services/apiClient';
import { isSupabaseConfigured, supabase } from '../services/supabaseClient';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [verifying, setVerifying] = useState(false);
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [backendError, setBackendError] = useState('');

  const loadUserProfile = useCallback(async (activeSession) => {
    if (!activeSession) {
      setProfile(null);
      setBackendError('');
      setLoading(false);
      return;
    }

    try {
      setBackendError('');
      const res = await api.get('/auth/me');
      setProfile(res.data);
    } catch (err) {
      if (err?.status === 401) {
        setSession(null);
        setProfile(null);
        setBackendError('');
        return;
      }

      setBackendError(err.message || 'Could not reach Express backend.');
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;

    supabase.auth.getSession().then(({ data: { session: initialSession } }) => {
      if (!mounted) return;

      setSession(initialSession);
      loadUserProfile(initialSession);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;

      setSession(nextSession);

      setTimeout(() => {
        if (mounted) loadUserProfile(nextSession);
      }, 0);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadUserProfile]);

  const signIn = async (email, password, expectedRole) => {
    if (!supabase) {
      throw new Error('Supabase is not configured in frontend/.env');
    }

    setVerifying(true);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;

      try {
        const result = await api.get('/auth/me');

        if (result.data.role !== expectedRole) {
          throw new Error(
            'This account belongs to a different portal. Select the correct role.'
          );
        }

        setProfile(result.data);
        return data;
      } catch (err) {
        await supabase.auth.signOut();
        setSession(null);
        setProfile(null);
        throw err;
      }
    } finally {
      setVerifying(false);
    }
  };

  const signUp = async ({
    fullName,
    email,
    password,
    requestedRole = 'employee',
  }) => {
    if (!supabase) {
      throw new Error('Supabase is not configured in frontend/.env');
    }

    const role = requestedRole === 'admin' ? 'admin' : 'employee';

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
          requested_role: role,
        },
      },
    });

    if (error) throw error;

    return data;
  };

  const signOut = async () => {
    if (!supabase) return;

    await supabase.auth.signOut();
    setSession(null);
    setProfile(null);
  };

  const refreshProfile = () => loadUserProfile(session);

  return (
    <AuthContext.Provider
      value={{
        session,
        profile,
        loading,
        verifying,
        backendError,
        isConfigured: isSupabaseConfigured,
        isAdmin: profile?.role === 'admin',
        signIn,
        signUp,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);

  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }

  return ctx;
}
