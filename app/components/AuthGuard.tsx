"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
} from "react";

import type { ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";

import {
  supabase,
  type Profile,
  type UserRole,
} from "../../lib/supabase";

import AuthScreen from "./AuthScreen";

import {
  Zap,
  Loader2,
  AlertCircle,
  RefreshCw,
  LogOut,
  ShieldCheck,
} from "lucide-react";

// =============================================
// AUTH CONTEXT TYPE
// =============================================

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  role: UserRole | null;
  loading: boolean;
  isAdmin: boolean;
  isCustomer: boolean;
  refreshProfile: () => Promise<void>;
  logout: () => Promise<void>;
}

interface AuthGuardProps {
  children: ReactNode;
}

// =============================================
// CREATE AUTH CONTEXT
// =============================================

const AuthContext =
  createContext<AuthContextType | undefined>(
    undefined
  );

// =============================================
// CUSTOM AUTH HOOK
// =============================================

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth harus digunakan di dalam AuthGuard."
    );
  }

  return context;
}

// =============================================
// AUTH GUARD
// =============================================

export default function AuthGuard({
  children,
}: AuthGuardProps) {
  const [user, setUser] =
    useState<User | null>(null);

  const [session, setSession] =
    useState<Session | null>(null);

  const [profile, setProfile] =
    useState<Profile | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [loggingOut, setLoggingOut] =
    useState(false);

  const mountedRef = useRef(false);
  const requestRef = useRef(0);

  // =============================================
  // LOAD USER PROFILE
  // =============================================

  const loadProfile = useCallback(
    async (userId: string): Promise<Profile> => {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .single();

      if (error) {
        console.error(
          "Load profile error:",
          error
        );

        throw new Error(
          "Kami belum dapat memuat profil kamu. Silakan coba lagi."
        );
      }

      if (!data) {
        throw new Error(
          "Profil akun kamu tidak ditemukan."
        );
      }

      if (
        data.role !== "admin" &&
        data.role !== "customer"
      ) {
        throw new Error(
          "Akun kamu belum memiliki akses yang sesuai."
        );
      }

      return data as Profile;
    },
    []
  );

  // =============================================
  // PROCESS AUTH SESSION
  // =============================================

  const processSession = useCallback(
    async (currentSession: Session | null) => {
      const requestId = ++requestRef.current;

      const isCurrent = () =>
        mountedRef.current &&
        requestId === requestRef.current;

      if (!mountedRef.current) return;

      setLoading(true);
      setError("");
      setProfile(null);

      try {
        if (!currentSession?.user) {
          if (!isCurrent()) return;

          setSession(null);
          setUser(null);
          setProfile(null);

          return;
        }

        setSession(currentSession);
        setUser(currentSession.user);

        const currentProfile =
          await loadProfile(
            currentSession.user.id
          );

        if (!isCurrent()) return;

        setProfile(currentProfile);

      } catch (err: unknown) {
        if (!isCurrent()) return;

        console.error(
          "AuthGuard error:",
          err
        );

        setProfile(null);

        setError(
          err instanceof Error
            ? err.message
            : "Kami belum dapat memuat akun kamu. Silakan coba lagi."
        );

      } finally {
        if (isCurrent()) {
          setLoading(false);
        }
      }
    },
    [loadProfile]
  );

  // =============================================
  // INITIAL AUTHENTICATION
  // =============================================

  useEffect(() => {
    mountedRef.current = true;

    let timer:
      | ReturnType<typeof setTimeout>
      | undefined;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (event, currentSession) => {
        if (!mountedRef.current) return;

        // Hindari reload dashboard ketika
        // access token diperbarui otomatis.

        if (
          event === "TOKEN_REFRESHED" &&
          currentSession?.user
        ) {
          setSession(currentSession);
          setUser(currentSession.user);

          return;
        }

        // Jangan menjalankan query langsung
        // di dalam callback auth listener.

        if (timer) {
          clearTimeout(timer);
        }

        if (event === "SIGNED_OUT") {
          requestRef.current++;

          setSession(null);
          setUser(null);
          setProfile(null);
          setError("");
          setLoading(false);

          return;
        }

        timer = setTimeout(() => {
          void processSession(currentSession);
        }, 0);
      }
    );

    return () => {
      mountedRef.current = false;
      requestRef.current++;

      if (timer) {
        clearTimeout(timer);
      }

      subscription.unsubscribe();
    };
  }, [processSession]);

  // =============================================
  // REFRESH USER PROFILE
  // =============================================

  const refreshProfile = useCallback(
    async () => {
      if (!user) return;

      const requestId = requestRef.current;

      const updatedProfile =
        await loadProfile(user.id);

      if (
        mountedRef.current &&
        requestId === requestRef.current
      ) {
        setProfile(updatedProfile);
      }
    },
    [user, loadProfile]
  );

  // =============================================
  // RETRY AUTHENTICATION
  // =============================================

  const retryAuthentication =
    useCallback(async () => {
      setLoading(true);
      setError("");

      try {
        const {
          data: { session: currentSession },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (sessionError) {
          throw sessionError;
        }

        await processSession(
          currentSession
        );

      } catch (err: unknown) {
        if (!mountedRef.current) return;

        console.error(
          "Session error:",
          err
        );

        setError(
          "Kami belum dapat memuat akun kamu. Periksa koneksi internet dan coba lagi."
        );

        setLoading(false);
      }
    }, [processSession]);

  // =============================================
  // LOGOUT
  // =============================================

  const logout = useCallback(async () => {
    setLoggingOut(true);

    try {
      const { error } =
        await supabase.auth.signOut();

      if (error) {
        throw error;
      }

      requestRef.current++;

      setUser(null);
      setSession(null);
      setProfile(null);
      setError("");
      setLoading(false);

    } catch (err: unknown) {
      console.error(
        "Logout error:",
        err
      );

      throw err;

    } finally {
      if (mountedRef.current) {
        setLoggingOut(false);
      }
    }
  }, []);

  // =============================================
  // USER ROLE
  // =============================================

  const role = profile?.role ?? null;

  const isAdmin = role === "admin";

  const isCustomer = role === "customer";

  // =============================================
  // AUTH CONTEXT VALUE
  // =============================================

  const contextValue: AuthContextType = {
    user,
    session,
    profile,
    role,
    loading,
    isAdmin,
    isCustomer,
    refreshProfile,
    logout,
  };

  // =============================================
  // PREMIUM LOADING SCREEN
  // =============================================

  if (loading || loggingOut) {
    return (
      <main
        className="va-loading-screen"
        aria-busy="true"
      >

        {/* ANIMATED BACKGROUND */}

        <div
          className="va-background"
          aria-hidden="true"
        >
          <div className="va-orb va-orb-one" />

          <div className="va-orb va-orb-two" />

          <div className="va-background-grid" />
        </div>

        {/* LOADING CONTENT */}

        <div className="va-loading-content">

          {/* VOLTRIDE LOGO */}

          <div className="va-loading-logo">
            <Zap
              size={38}
              fill="currentColor"
            />
          </div>

          {/* BRAND NAME */}

          <div className="va-loading-brand">
            volt<span>ride.</span>
          </div>

          {/* BRAND DESCRIPTION */}

          <p>
            Smart Electric Mobility
          </p>

          {/* LOADING PROGRESS */}

          <div
            className="va-loading-progress"
            aria-hidden="true"
          >
            <span />
          </div>

          {/* LOADING STATUS */}

          <div
            className="va-loading-status"
            role="status"
            aria-live="polite"
          >

            <Loader2
              size={17}
              className="va-spinner"
              aria-hidden="true"
            />

            <span>
              {loggingOut
                ? "Sedang keluar dari akun..."
                : "Menyiapkan VoltRide..."}
            </span>

          </div>

        </div>

        {/* PREMIUM BRAND FOOTER */}

        <footer className="va-loading-footer">

          <span
            className="va-footer-dot"
            aria-hidden="true"
          />

          <span>
            Ride smarter. Go greener.
          </span>

        </footer>

      </main>
    );
  }

  // =============================================
  // ERROR SCREEN
  // =============================================

  if (error) {
    return (
      <main className="va-guard-error">

        {/* BACKGROUND */}

        <div
          className="va-background"
          aria-hidden="true"
        >
          <div className="va-orb va-orb-one" />

          <div className="va-orb va-orb-two" />
        </div>

        {/* ERROR CARD */}

        <section className="va-error-card">

          <div className="va-error-icon">
            <AlertCircle size={36} />
          </div>

          <div className="va-error-badge">
            VOLTRIDE
          </div>

          <h1>
            Terjadi Kendala
          </h1>

          <p>
            Kami belum dapat memuat akun
            VoltRide kamu.
          </p>

          <div
            className="va-error-message"
            role="alert"
          >
            {error}
          </div>

          {/* ERROR ACTIONS */}

          <div className="va-error-actions">

            <button
              type="button"
              className="va-submit-button"
              onClick={() => {
                void retryAuthentication();
              }}
            >
              <RefreshCw size={18} />

              Coba Lagi
            </button>

            <button
              type="button"
              className="va-secondary-button"
              onClick={async () => {
                try {
                  await logout();
                } catch {
                  alert(
                    "Belum dapat keluar dari akun. Silakan coba lagi."
                  );
                }
              }}
            >
              <LogOut size={18} />

              Kembali ke Login
            </button>

          </div>

        </section>

      </main>
    );
  }

  // =============================================
  // USER NOT AUTHENTICATED
  // =============================================

  if (!session || !user) {
    return <AuthScreen />;
  }

  // =============================================
  // INVALID PROFILE
  // =============================================

  if (!profile || !role) {
    return (
      <main className="va-guard-error">

        {/* BACKGROUND */}

        <div
          className="va-background"
          aria-hidden="true"
        >
          <div className="va-orb va-orb-one" />

          <div className="va-orb va-orb-two" />
        </div>

        {/* ACCESS CARD */}

        <section className="va-error-card">

          <div className="va-error-icon">
            <ShieldCheck size={36} />
          </div>

          <div className="va-error-badge">
            VOLTRIDE
          </div>

          <h1>
            Akses Belum Tersedia
          </h1>

          <p>
            Kami belum dapat menyiapkan akun kamu.
            Silakan coba kembali atau hubungi
            tim VoltRide.
          </p>

          {/* ACCESS ACTIONS */}

          <div className="va-error-actions">

            <button
              type="button"
              className="va-submit-button"
              onClick={() => {
                void retryAuthentication();
              }}
            >
              <RefreshCw size={18} />

              Coba Lagi
            </button>

            <button
              type="button"
              className="va-secondary-button"
              onClick={async () => {
                try {
                  await logout();
                } catch {
                  alert(
                    "Belum dapat keluar dari akun."
                  );
                }
              }}
            >
              <LogOut size={18} />

              Kembali ke Login
            </button>

          </div>

        </section>

      </main>
    );
  }

  // =============================================
  // AUTHENTICATED APPLICATION
  // =============================================

  return (
    <AuthContext.Provider
      value={contextValue}
    >
      {children}
    </AuthContext.Provider>
  );
}