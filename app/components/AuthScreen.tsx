"use client";

import { useState } from "react";
import type { FormEvent } from "react";

import { supabase } from "../../lib/supabase";

import {
  Zap,
  Bike,
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  Leaf,
  CheckCircle,
  AlertCircle,
  Loader2,
  Clock,
  MapPin,
  BatteryCharging,
  ChevronRight,
  Sparkles,
} from "lucide-react";

// ==========================================
// TYPES
// ==========================================

type AuthMode = "login" | "register" | "forgot";

interface AuthScreenProps {
  onLogin?: () => void;
  onSuccess?: () => void;
}

// ==========================================
// ERROR MESSAGE
// ==========================================

function getErrorMessage(message: string) {
  const error = message.toLowerCase();

  if (error.includes("invalid login credentials")) {
    return "Email atau password yang kamu masukkan salah.";
  }

  if (error.includes("email not confirmed")) {
    return "Silakan verifikasi email kamu terlebih dahulu.";
  }

  if (error.includes("already registered")) {
    return "Email ini sudah terdaftar. Silakan masuk.";
  }

  if (error.includes("rate limit")) {
    return "Terlalu banyak percobaan. Silakan coba beberapa saat lagi.";
  }

  if (
    error.includes("failed to fetch") ||
    error.includes("network")
  ) {
    return "Koneksi internet bermasalah. Silakan coba kembali.";
  }

  return "Terjadi kesalahan. Silakan coba kembali.";
}

// ==========================================
// AUTH SCREEN
// ==========================================

export default function AuthScreen({
  onLogin,
  onSuccess,
}: AuthScreenProps) {
  const [mode, setMode] = useState<AuthMode>("login");

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] =
    useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // ==========================================
  // CHANGE MODE
  // ==========================================

  function changeMode(nextMode: AuthMode) {
    if (loading) return;

    setMode(nextMode);
    setError("");
    setSuccess("");
    setPassword("");
    setConfirmPassword("");
    setShowPassword(false);
    setShowConfirmPassword(false);
  }

  // ==========================================
  // VALIDATION
  // ==========================================

  function validateForm() {
    const normalizedEmail = email.trim();

    if (mode === "register" && fullName.trim().length < 3) {
      return "Nama lengkap minimal 3 karakter.";
    }

    if (!normalizedEmail) {
      return "Silakan masukkan alamat email kamu.";
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return "Alamat email yang kamu masukkan tidak valid.";
    }

    if (mode !== "forgot" && !password) {
      return "Silakan masukkan password kamu.";
    }

    if (mode === "register") {
      if (password.length < 8) {
        return "Password minimal 8 karakter.";
      }

      if (password !== confirmPassword) {
        return "Konfirmasi password tidak sesuai.";
      }
    }

    return "";
  }

  // ==========================================
  // AUTHENTICATION
  // ==========================================

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (loading) return;

    setError("");
    setSuccess("");

    const validationError = validateForm();

    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);

    try {
      const normalizedEmail = email.trim().toLowerCase();

      // LOGIN
      if (mode === "login") {
        const { data, error: loginError } =
          await supabase.auth.signInWithPassword({
            email: normalizedEmail,
            password,
          });

        if (loginError) throw loginError;

        if (!data.session) {
          throw new Error("Session unavailable");
        }

        onLogin?.();
        onSuccess?.();
      }

      // REGISTER
      if (mode === "register") {
        const { data, error: registerError } =
          await supabase.auth.signUp({
            email: normalizedEmail,
            password,
            options: {
              data: {
                full_name: fullName.trim(),
              },
            },
          });

        if (registerError) throw registerError;

        if (data.session) {
          onLogin?.();
          onSuccess?.();
        } else {
          setMode("login");
          setPassword("");
          setConfirmPassword("");
          setShowPassword(false);
          setShowConfirmPassword(false);

          setSuccess(
            "Pendaftaran berhasil. Silakan periksa email untuk verifikasi jika diperlukan, kemudian masuk."
          );
        }
      }

      // FORGOT PASSWORD
      if (mode === "forgot") {
        const { error: resetError } =
          await supabase.auth.resetPasswordForEmail(
            normalizedEmail,
            {
              redirectTo: `${window.location.origin}/reset-password`,
            }
          );

        if (resetError) throw resetError;

        setSuccess(
          "Jika email kamu terdaftar, petunjuk untuk mengatur ulang password akan dikirimkan."
        );
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unknown error";

      setError(getErrorMessage(message));
    } finally {
      setLoading(false);
    }
  }

  // ==========================================
  // PAGE CONTENT
  // ==========================================

  const pageContent = {
    login: {
      badge: "SELAMAT DATANG KEMBALI",
      title: "Mulai perjalananmu.",
      description:
        "Masuk ke akunmu dan nikmati perjalanan yang lebih mudah bersama VoltRide.",
      button: "Masuk ke VoltRide",
    },

    register: {
      badge: "PERJALANAN BARU",
      title: "Bergabung bersama kami.",
      description:
        "Buat akun dan temukan cara baru untuk menikmati perjalanan sehari-hari.",
      button: "Buat akun sekarang",
    },

    forgot: {
      badge: "PEMULIHAN AKUN",
      title: "Lupa password?",
      description:
        "Masukkan email yang terdaftar untuk mengatur ulang password akunmu.",
      button: "Kirim petunjuk pemulihan",
    },
  };

  const content = pageContent[mode];

  // ==========================================
  // RENDER
  // ==========================================

  return (
    <main className="va-page">
      {/* ANIMATED BACKGROUND */}

      <div className="va-background" aria-hidden="true">
        <div className="va-orb va-orb-one" />
        <div className="va-orb va-orb-two" />
        <div className="va-orb va-orb-three" />
        <div className="va-background-grid" />

        {Array.from({ length: 18 }, (_, index) => (
          <span
            key={index}
            className="va-particle"
            style={{
              left: `${(index * 37 + 13) % 100}%`,
              top: `${(index * 23 + 7) % 100}%`,
              animationDelay: `${index * -0.65}s`,
              animationDuration: `${7 + (index % 5)}s`,
            }}
          />
        ))}
      </div>

      <div className="va-container">
        {/* ==========================================
            LEFT BRAND PANEL
        ========================================== */}

        <section className="va-brand-panel">
          <div className="va-brand-decoration" />

          {/* LOGO */}

          <div className="va-brand">
            <div className="va-logo">
              <Zap size={27} fill="currentColor" />
            </div>

            <div className="va-brand-text">
              <strong>
                volt<span>ride.</span>
              </strong>

              <small>Electric mobility</small>
            </div>
          </div>

          {/* HERO CONTENT */}

          <div className="va-brand-content">
            <div className="va-brand-badge">
              <span className="va-live-dot" />
              THE FUTURE IS ELECTRIC
            </div>

            <h1>
              Ride smarter.
              <br />
              <span>Live greener.</span>
            </h1>

            <p>
              Jelajahi kota dengan cara yang lebih praktis,
              nyaman, dan ramah lingkungan. Perjalanan
              berikutnya dimulai di sini.
            </p>
          </div>

          {/* HERO ILLUSTRATION */}

          <div className="va-illustration" aria-hidden="true">
            <div className="va-ring va-ring-one" />
            <div className="va-ring va-ring-two" />
            <div className="va-ring va-ring-three" />

            <div className="va-bike-glow" />

            <div className="va-bike-icon">
              <Bike size={115} strokeWidth={1.4} />
            </div>

            <div className="va-floating-icon va-floating-zap">
              <Zap size={24} fill="currentColor" />
            </div>

            <div className="va-floating-icon va-floating-leaf">
              <Leaf size={23} />
            </div>

            <span className="va-orbit-dot va-orbit-dot-one" />
            <span className="va-orbit-dot va-orbit-dot-two" />

            <div className="va-floating-card va-card-battery">
              <div className="va-floating-card-icon">
                <BatteryCharging size={20} />
              </div>

              <div>
                <strong>100% Electric</strong>
                <small>Energi lebih bersih</small>
              </div>
            </div>

            <div className="va-floating-card va-card-location">
              <div className="va-floating-card-icon">
                <MapPin size={19} />
              </div>

              <div>
                <strong>Explore more</strong>
                <small>Jelajahi kotamu</small>
              </div>
            </div>
          </div>

          {/* BENEFITS */}

          <div className="va-brand-features">
            <div className="va-feature">
              <div className="va-feature-icon">
                <Zap size={19} />
              </div>

              <div>
                <strong>Mudah & Praktis</strong>
                <p>Sewa motor dalam beberapa langkah.</p>
              </div>

              <ChevronRight
                size={16}
                className="va-feature-arrow"
              />
            </div>

            <div className="va-feature">
              <div className="va-feature-icon">
                <Clock size={19} />
              </div>

              <div>
                <strong>Waktu Fleksibel</strong>
                <p>Pilih durasi sesuai kebutuhanmu.</p>
              </div>

              <ChevronRight
                size={16}
                className="va-feature-arrow"
              />
            </div>

            <div className="va-feature">
              <div className="va-feature-icon">
                <Leaf size={19} />
              </div>

              <div>
                <strong>Ramah Lingkungan</strong>
                <p>Mobilitas dengan kendaraan listrik.</p>
              </div>

              <ChevronRight
                size={16}
                className="va-feature-arrow"
              />
            </div>
          </div>

          {/* BRAND FOOTER */}

          <footer className="va-brand-footer">
            <span>
              <span className="va-live-dot" />
              Your journey starts here.
            </span>

            <span>EST. 2026</span>
          </footer>
        </section>

        {/* ==========================================
            RIGHT AUTH PANEL
        ========================================== */}

        <section className="va-auth-panel">
          <div className="va-mobile-brand">
            <div className="va-logo">
              <Zap size={25} fill="currentColor" />
            </div>

            <div className="va-brand-text">
              <strong>
                volt<span>ride.</span>
              </strong>

              <small>Electric mobility</small>
            </div>
          </div>

          <div className="va-auth-wrapper">
            <div
              key={mode}
              className="va-auth-content va-page-enter"
            >
              {/* HEADING */}

              <div className="va-auth-heading">
                <div className="va-auth-badge">
                  <Sparkles size={13} />
                  {content.badge}
                </div>

                <h2>{content.title}</h2>

                <p>{content.description}</p>
              </div>

              {/* LOGIN / REGISTER TABS */}

              {mode !== "forgot" && (
                <div className="va-tabs">
                  <div
                    className={`va-tab-indicator ${
                      mode === "register" ? "register" : ""
                    }`}
                  />

                  <button
                    type="button"
                    disabled={loading}
                    className={mode === "login" ? "active" : ""}
                    onClick={() => changeMode("login")}
                  >
                    Masuk
                  </button>

                  <button
                    type="button"
                    disabled={loading}
                    className={
                      mode === "register" ? "active" : ""
                    }
                    onClick={() => changeMode("register")}
                  >
                    Daftar akun
                  </button>
                </div>
              )}

              {/* ERROR MESSAGE */}

              {error && (
                <div
                  className="va-alert va-alert-error"
                  role="alert"
                >
                  <AlertCircle size={19} />
                  <span>{error}</span>
                </div>
              )}

              {/* SUCCESS MESSAGE */}

              {success && (
                <div
                  className="va-alert va-alert-success"
                  role="status"
                >
                  <CheckCircle size={19} />
                  <span>{success}</span>
                </div>
              )}

              {/* AUTH FORM */}

              <form
                className="va-form"
                onSubmit={handleSubmit}
                noValidate
              >
                {/* FULL NAME */}

                {mode === "register" && (
                  <div className="va-form-group">
                    <label htmlFor="va-fullname">
                      Nama lengkap
                    </label>

                    <div className="va-input">
                      <User size={19} />

                      <input
                        id="va-fullname"
                        type="text"
                        placeholder="Masukkan nama lengkap"
                        value={fullName}
                        onChange={(event) =>
                          setFullName(event.target.value)
                        }
                        autoComplete="name"
                        disabled={loading}
                        required
                      />
                    </div>
                  </div>
                )}

                {/* EMAIL */}

                <div className="va-form-group">
                  <label htmlFor="va-email">
                    Alamat email
                  </label>

                  <div className="va-input">
                    <Mail size={19} />

                    <input
                      id="va-email"
                      type="email"
                      placeholder="nama@email.com"
                      value={email}
                      onChange={(event) =>
                        setEmail(event.target.value)
                      }
                      autoComplete="email"
                      disabled={loading}
                      required
                    />
                  </div>
                </div>

                {/* PASSWORD */}

                {mode !== "forgot" && (
                  <div className="va-form-group">
                    <div className="va-label-row">
                      <label htmlFor="va-password">
                        Password
                      </label>

                      {mode === "login" && (
                        <button
                          type="button"
                          className="va-text-button"
                          disabled={loading}
                          onClick={() => changeMode("forgot")}
                        >
                          Lupa password?
                        </button>
                      )}
                    </div>

                    <div className="va-input">
                      <Lock size={19} />

                      <input
                        id="va-password"
                        type={showPassword ? "text" : "password"}
                        placeholder="Masukkan password"
                        value={password}
                        onChange={(event) =>
                          setPassword(event.target.value)
                        }
                        autoComplete={
                          mode === "register"
                            ? "new-password"
                            : "current-password"
                        }
                        disabled={loading}
                        required
                      />

                      <button
                        type="button"
                        className="va-password-toggle"
                        aria-label={
                          showPassword
                            ? "Sembunyikan password"
                            : "Tampilkan password"
                        }
                        onClick={() =>
                          setShowPassword(!showPassword)
                        }
                      >
                        {showPassword ? (
                          <EyeOff size={19} />
                        ) : (
                          <Eye size={19} />
                        )}
                      </button>
                    </div>

                    {mode === "register" && (
                      <div className="va-password-strength">
                        <div
                          className={
                            password.length > 0 ? "filled" : ""
                          }
                        />

                        <div
                          className={
                            password.length >= 8 ? "filled" : ""
                          }
                        />

                        <div
                          className={
                            password.length >= 12 ? "filled" : ""
                          }
                        />

                        <div
                          className={
                            password.length >= 16 ? "filled" : ""
                          }
                        />
                      </div>
                    )}

                    {mode === "register" && (
                      <small className="va-field-hint">
                        Gunakan minimal 8 karakter.
                      </small>
                    )}
                  </div>
                )}

                {/* CONFIRM PASSWORD */}

                {mode === "register" && (
                  <div className="va-form-group">
                    <label htmlFor="va-confirm-password">
                      Konfirmasi password
                    </label>

                    <div className="va-input">
                      <Lock size={19} />

                      <input
                        id="va-confirm-password"
                        type={
                          showConfirmPassword
                            ? "text"
                            : "password"
                        }
                        placeholder="Masukkan ulang password"
                        value={confirmPassword}
                        onChange={(event) =>
                          setConfirmPassword(event.target.value)
                        }
                        autoComplete="new-password"
                        disabled={loading}
                        required
                      />

                      <button
                        type="button"
                        className="va-password-toggle"
                        aria-label={
                          showConfirmPassword
                            ? "Sembunyikan konfirmasi password"
                            : "Tampilkan konfirmasi password"
                        }
                        onClick={() =>
                          setShowConfirmPassword(
                            !showConfirmPassword
                          )
                        }
                      >
                        {showConfirmPassword ? (
                          <EyeOff size={19} />
                        ) : (
                          <Eye size={19} />
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {/* SUBMIT BUTTON */}

                <button
                  type="submit"
                  className="va-submit-button"
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <Loader2
                        size={20}
                        className="va-spinner"
                      />

                      <span>Mohon tunggu...</span>
                    </>
                  ) : (
                    <>
                      <span>{content.button}</span>
                      <ArrowRight size={19} />
                    </>
                  )}
                </button>
              </form>

              {/* SWITCH MODE */}

              {mode === "login" && (
                <div className="va-switch-mode">
                  <span>Belum memiliki akun?</span>

                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => changeMode("register")}
                  >
                    Daftar sekarang
                  </button>
                </div>
              )}

              {mode === "register" && (
                <div className="va-switch-mode">
                  <span>Sudah memiliki akun?</span>

                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => changeMode("login")}
                  >
                    Masuk sekarang
                  </button>
                </div>
              )}

              {mode === "forgot" && (
                <button
                  type="button"
                  className="va-back-button"
                  disabled={loading}
                  onClick={() => changeMode("login")}
                >
                  <ArrowLeft size={17} />
                  Kembali ke halaman masuk
                </button>
              )}

              {/* USER-ORIENTED INFORMATION */}

              <div className="va-security-info">
                <div className="va-security-icon">
                  <ShieldCheck size={21} />
                </div>

                <div>
                  <strong>Privasi akunmu penting.</strong>

                  <p>
                    Jangan bagikan password kepada siapa pun.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* AUTH FOOTER */}

          <footer className="va-auth-footer">
            <span>
              © {new Date().getFullYear()} VoltRide.
            </span>

            <span>
              <Leaf size={14} />
              Ride green. Live better.
            </span>
          </footer>
        </section>
      </div>
    </main>
  );
}