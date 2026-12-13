"use client";

import AuthGuard from "./components/AuthGuard";
import AuthScreen from "./components/AuthScreen";
import AdminDashboard from "./components/AdminDashboard";
import CustomerDashboard from "./components/CustomerDashboard";

import { useAuth } from "./components/AuthGuard";
import { Zap, Loader2, ShieldCheck } from "lucide-react";

// =============================================
// LOADING SCREEN
// =============================================

function LoadingScreen() {
  return (
    <main className="vr-loading-page">

      <div className="vr-loading-background">
        <div className="vr-loading-orb orb-one" />
        <div className="vr-loading-orb orb-two" />
        <div className="vr-loading-grid" />
      </div>

      <div className="vr-loading-container">

        <div className="vr-loading-logo">
          <Zap size={42} fill="currentColor" />
        </div>

        <h1>
          volt<span>ride.</span>
        </h1>

        <p>Smart Electric Mobility</p>

        <div className="vr-loading-indicator">
          <Loader2 size={20} />
          <span>Memuat aplikasi...</span>
        </div>

        <div className="vr-loading-track">
          <div className="vr-loading-bar" />
        </div>

      </div>

      <footer className="vr-loading-footer">
        Ride smarter. Go greener.
      </footer>

    </main>
  );
}

// =============================================
// ACCESS DENIED SCREEN
// =============================================

function AccessDenied() {
  const { logout } = useAuth();

  return (
    <main className="vr-access-page">

      <div className="vr-access-card">

        <div className="vr-access-icon">
          <ShieldCheck size={42} />
        </div>

        <span className="vr-access-label">
          ACCESS RESTRICTED
        </span>

        <h1>Akses Tidak Tersedia</h1>

        <p>
          Role akun kamu tidak valid atau profil
          belum tersedia. Silakan hubungi
          administrator VoltRide.
        </p>

        <button
          type="button"
          className="vr-access-button"
          onClick={() => void logout()}
        >
          Kembali ke Login
        </button>

      </div>

    </main>
  );
}

// =============================================
// APPLICATION ROUTER
// =============================================

function AppRouter() {
  const {
    user,
    profile,
    loading,
  } = useAuth();

  // Loading authentication

  if (loading) {
    return <LoadingScreen />;
  }

  // User belum login

  if (!user) {
    return <AuthScreen />;
  }

  // User tidak memiliki profil

  if (!profile) {
    return <AccessDenied />;
  }

  // Admin dashboard

  if (profile.role === "admin") {
    return <AdminDashboard />;
  }

  // Customer dashboard

  if (profile.role === "customer") {
    return <CustomerDashboard />;
  }

  // Role tidak valid

  return <AccessDenied />;
}

// =============================================
// MAIN APPLICATION
// =============================================

export default function Home() {
  return (
    <AuthGuard>
      <AppRouter />
    </AuthGuard>
  );
}