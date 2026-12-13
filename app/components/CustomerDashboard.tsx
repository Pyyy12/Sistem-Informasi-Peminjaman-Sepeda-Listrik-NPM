"use client";

import {
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";

import type { FormEvent } from "react";

import {
  Zap,
  Bike,
  LayoutDashboard,
  History,
  Menu,
  X,
  Sun,
  Moon,
  User,
  LogOut,
  ChevronDown,
  ChevronRight,
  ArrowRight,
  ArrowUpRight,
  BatteryCharging,
  Gauge,
  MapPin,
  Clock,
  Calendar,
  Wallet,
  Search,
  Leaf,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RefreshCw,
  Plus,
  Minus,
  Mail,
  Phone,
  Save,
  Settings,
  ShieldCheck,
  CreditCard,
  Bell,
} from "lucide-react";

import {
  supabase,
  formatRupiah,
} from "../../lib/supabase";

import { useAuth } from "./AuthGuard";

// =============================================
// TYPES
// =============================================

type CustomerView =
  | "Dashboard"
  | "Sewa Motor"
  | "Riwayat"
  | "Profil";

type Theme = "dark" | "light";

interface Motor {
  id: string;
  code: string;
  name: string;
  description: string | null;
  image_url: string | null;
  battery: number;
  range_km: number;
  max_speed: number;
  location: string;
  price: number;
  color: string;
  status: string;
}

interface Rental {
  id: string;
  user_id: string;
  motor_id: string;
  duration_minutes: number;
  price_per_30_minutes: number;
  total_price: number;
  start_time: string | null;
  end_time: string | null;
  status: string;
  created_at: string;
}

interface Notice {
  type: "success" | "error";
  message: string;
}

// =============================================
// NAVIGATION
// =============================================

const customerMenus = [
  {
    name: "Dashboard" as CustomerView,
    icon: LayoutDashboard,
  },
  {
    name: "Sewa Motor" as CustomerView,
    icon: Bike,
  },
  {
    name: "Riwayat" as CustomerView,
    icon: History,
  },
];

const pageDescriptions: Record<
  CustomerView,
  string
> = {
  Dashboard:
    "Perjalanan ramah lingkungan dimulai di sini.",

  "Sewa Motor":
    "Temukan motor listrik untuk perjalananmu.",

  Riwayat:
    "Pantau seluruh aktivitas penyewaanmu.",

  Profil:
    "Kelola informasi dan preferensi akunmu.",
};

// =============================================
// HELPERS
// =============================================

function getInitial(name: string) {
  return (
    name.trim().charAt(0).toUpperCase() || "C"
  );
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error) {
    return error.message;
  }

  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error
  ) {
    return String(error.message);
  }

  return "Terjadi kesalahan. Silakan coba lagi.";
}

function formatDate(value?: string | null) {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function formatCountdown(seconds: number) {
  const safeSeconds = Math.max(0, seconds);

  const hours = Math.floor(
    safeSeconds / 3600
  );

  const minutes = Math.floor(
    (safeSeconds % 3600) / 60
  );

  const remainingSeconds =
    safeSeconds % 60;

  return [
    hours,
    minutes,
    remainingSeconds,
  ]
    .map((value) =>
      String(value).padStart(2, "0")
    )
    .join(":");
}

function getStatusLabel(status: string) {
  const labels: Record<string, string> = {
    available: "Tersedia",
    rented: "Disewa",
    maintenance: "Maintenance",
    unavailable: "Tidak Tersedia",
    active: "Berlangsung",
    completed: "Selesai",
    pending: "Menunggu Pembayaran",
    cancelled: "Dibatalkan",
    paid: "Dibayar",
    failed: "Gagal",
  };

  return labels[status] || status;
}

function getStatusClass(status: string) {
  if (
    status === "available" ||
    status === "completed" ||
    status === "paid"
  ) {
    return "success";
  }

  if (
    status === "active" ||
    status === "rented"
  ) {
    return "info";
  }

  if (
    status === "pending" ||
    status === "maintenance"
  ) {
    return "warning";
  }

  return "danger";
}

// =============================================
// CUSTOMER DASHBOARD
// =============================================

export default function CustomerDashboard() {
  const {
    user,
    profile,
    isAdmin,
    refreshProfile,
    logout,
  } = useAuth();

  // ===========================================
  // NAVIGATION STATE
  // ===========================================

  const [view, setView] =
    useState<CustomerView>("Dashboard");

  const [theme, setTheme] =
    useState<Theme>("dark");

  const [sidebarOpen, setSidebarOpen] =
    useState(true);

  const [
    mobileSidebarOpen,
    setMobileSidebarOpen,
  ] = useState(false);

  const [profileOpen, setProfileOpen] =
    useState(false);

  const profileRef =
    useRef<HTMLDivElement>(null);

  // ===========================================
  // DATABASE STATE
  // ===========================================

  const [motors, setMotors] =
    useState<Motor[]>([]);

  const [rentals, setRentals] =
    useState<Rental[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [refreshing, setRefreshing] =
    useState(false);

  const [saving, setSaving] =
    useState(false);

  const [dataError, setDataError] =
    useState("");

  const [notice, setNotice] =
    useState<Notice | null>(null);

  // ===========================================
  // SEARCH AND FILTER
  // ===========================================

  const [search, setSearch] =
    useState("");

  const [motorFilter, setMotorFilter] =
    useState("all");

  const [historyFilter, setHistoryFilter] =
    useState("all");

  // ===========================================
  // RENTAL STATE
  // ===========================================

  const [selectedMotor, setSelectedMotor] =
    useState<Motor | null>(null);

  const [duration, setDuration] =
    useState(30);

  const [checkoutStep, setCheckoutStep] =
    useState<1 | 2>(1);

  const [remainingTime, setRemainingTime] =
    useState(0);

  const [logoutOpen, setLogoutOpen] =
    useState(false);

  // ===========================================
  // PROFILE STATE
  // ===========================================

  const [fullName, setFullName] =
    useState(profile?.full_name || "");

  const [phone, setPhone] =
    useState(profile?.phone || "");

  const customerName =
    profile?.full_name || "Customer";

  const customerEmail =
    user?.email || profile?.email || "";

  // ===========================================
  // THEME
  // ===========================================

  useEffect(() => {
    const savedTheme = localStorage.getItem(
      "voltride-customer-theme"
    );

    if (
      savedTheme === "dark" ||
      savedTheme === "light"
    ) {
      setTheme(savedTheme);
    }
  }, []);

  function toggleTheme() {
    const nextTheme =
      theme === "dark" ? "light" : "dark";

    setTheme(nextTheme);

    localStorage.setItem(
      "voltride-customer-theme",
      nextTheme
    );
  }

  // ===========================================
  // SYNC PROFILE
  // ===========================================

  useEffect(() => {
    setFullName(profile?.full_name || "");
    setPhone(profile?.phone || "");
  }, [profile]);

  // ===========================================
  // PROFILE DROPDOWN
  // ===========================================

  useEffect(() => {
    function handleClickOutside(
      event: MouseEvent
    ) {
      if (
        profileRef.current &&
        !profileRef.current.contains(
          event.target as Node
        )
      ) {
        setProfileOpen(false);
      }
    }

    document.addEventListener(
      "mousedown",
      handleClickOutside
    );

    return () => {
      document.removeEventListener(
        "mousedown",
        handleClickOutside
      );
    };
  }, []);

  // ===========================================
  // AUTO CLOSE NOTIFICATION
  // ===========================================

  useEffect(() => {
    if (!notice) return;

    const timer = setTimeout(() => {
      setNotice(null);
    }, 5000);

    return () => clearTimeout(timer);
  }, [notice]);

  // ===========================================
  // LOAD DATA FROM SUPABASE
  // ===========================================

  const loadData = useCallback(
    async (silent = false) => {
      if (!user?.id || isAdmin) return;

      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setDataError("");

      try {
        const [
          motorResult,
          rentalResult,
        ] = await Promise.all([
          supabase
            .from("motors")
            .select("*")
            .order("code", {
              ascending: true,
            }),

          supabase
            .from("rentals")
            .select("*")
            .eq("user_id", user.id)
            .order("created_at", {
              ascending: false,
            }),
        ]);

        if (motorResult.error) {
          throw motorResult.error;
        }

        if (rentalResult.error) {
          throw rentalResult.error;
        }

        setMotors(
          (motorResult.data || []) as Motor[]
        );

        setRentals(
          (rentalResult.data || []) as Rental[]
        );

      } catch (error) {
        const message =
          getErrorMessage(error);

        console.error(
          "Customer load data:",
          error
        );

        setDataError(message);

        setNotice({
          type: "error",
          message,
        });

      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user?.id, isAdmin]
  );

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // ===========================================
  // REFRESH DATA PERIODICALLY
  // ===========================================

  useEffect(() => {
    if (!user?.id || isAdmin) return;

    const interval = setInterval(() => {
      void loadData(true);
    }, 30000);

    return () => clearInterval(interval);
  }, [user?.id, isAdmin, loadData]);

  // ===========================================
  // NAVIGATION
  // ===========================================

  function navigate(nextView: CustomerView) {
    setView(nextView);
    setMobileSidebarOpen(false);
    setProfileOpen(false);

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  function toggleSidebar() {
    if (window.innerWidth < 1024) {
      setMobileSidebarOpen(
        (previous) => !previous
      );
    } else {
      setSidebarOpen(
        (previous) => !previous
      );
    }
  }

  // ===========================================
  // STATISTICS
  // ===========================================

  const availableMotors = motors.filter(
    (motor) =>
      motor.status === "available"
  );

  const completedRentals = rentals.filter(
    (rental) =>
      rental.status === "completed"
  );

  const activeRental = rentals.find(
    (rental) =>
      rental.status === "active"
  );

  const pendingRental = rentals.find(
    (rental) =>
      rental.status === "pending"
  );

  const totalRentals = rentals.length;

  const totalRentalValue =
    completedRentals.reduce(
      (total, rental) =>
        total + Number(
          rental.total_price || 0
        ),
      0
    );

  const totalMinutes =
    completedRentals.reduce(
      (total, rental) =>
        total + Number(
          rental.duration_minutes || 0
        ),
      0
    );

  const totalHours =
    Math.round(
      (totalMinutes / 60) * 10
    ) / 10;

  // ===========================================
  // COUNTDOWN ACTIVE RENTAL
  // ===========================================

  const activeRentalEndTime =
    activeRental?.end_time;

  useEffect(() => {
    if (!activeRentalEndTime) {
      setRemainingTime(0);
      return;
    }

    function updateCountdown() {
      const endTime = new Date(
        activeRentalEndTime!
      ).getTime();

      if (!Number.isFinite(endTime)) {
        setRemainingTime(0);
        return;
      }

      const difference = Math.max(
        0,
        Math.floor(
          (endTime - Date.now()) / 1000
        )
      );

      setRemainingTime(difference);
    }

    updateCountdown();

    const interval = setInterval(
      updateCountdown,
      1000
    );

    return () => clearInterval(interval);
  }, [activeRentalEndTime]);

  const rentalProgress =
    activeRental &&
    activeRental.duration_minutes > 0
      ? Math.max(
          0,
          Math.min(
            100,
            (remainingTime /
              (
                activeRental.duration_minutes *
                60
              )) *
              100
          )
        )
      : 0;

  // ===========================================
  // FILTER DATA
  // ===========================================

  const filteredMotors = motors.filter(
    (motor) => {
      const keyword =
        search.toLowerCase().trim();

      const matchesSearch =
        motor.name
          .toLowerCase()
          .includes(keyword) ||
        motor.code
          .toLowerCase()
          .includes(keyword) ||
        (motor.location || "")
          .toLowerCase()
          .includes(keyword);

      const matchesFilter =
        motorFilter === "all" ||
        motor.status === motorFilter;

      return matchesSearch && matchesFilter;
    }
  );

  const filteredRentals = rentals.filter(
    (rental) =>
      historyFilter === "all" ||
      rental.status === historyFilter
  );

  function getMotorName(id: string) {
    return (
      motors.find(
        (motor) => motor.id === id
      )?.name || "Motor Listrik"
    );
  }

  function getMotorCode(id: string) {
    return (
      motors.find(
        (motor) => motor.id === id
      )?.code || "-"
    );
  }

  // ===========================================
  // RENTAL CHECKOUT
  // ===========================================

  const totalPrice = selectedMotor
    ? Number(selectedMotor.price) *
      (duration / 30)
    : 0;

  function openRental(motor: Motor) {
    if (activeRental || pendingRental) {
      setNotice({
        type: "error",
        message:
          "Selesaikan penyewaan atau pesanan sebelumnya terlebih dahulu.",
      });

      return;
    }

    if (motor.status !== "available") {
      setNotice({
        type: "error",
        message:
          "Motor sedang tidak tersedia.",
      });

      return;
    }

    setSelectedMotor(motor);
    setDuration(30);
    setCheckoutStep(1);
  }

  function closeRental() {
    if (saving) return;

    setSelectedMotor(null);
    setCheckoutStep(1);
    setDuration(30);
  }

  function increaseDuration() {
    setDuration((previous) =>
      Math.min(120, previous + 30)
    );
  }

  function decreaseDuration() {
    setDuration((previous) =>
      Math.max(30, previous - 30)
    );
  }

  // ===========================================
  // CREATE RENTAL IN DATABASE
  // ===========================================

  async function handleCreateRental() {
    if (
      !selectedMotor ||
      !user ||
      isAdmin ||
      saving
    ) {
      return;
    }

    if (activeRental || pendingRental) {
      setNotice({
        type: "error",
        message:
          "Kamu masih memiliki penyewaan atau pesanan yang belum selesai.",
      });

      return;
    }

    if (
      ![30, 60, 90, 120].includes(duration)
    ) {
      setNotice({
        type: "error",
        message: "Durasi sewa tidak valid.",
      });

      return;
    }

    setSaving(true);

    try {
      const { error } = await supabase.rpc(
        "create_customer_rental",
        {
          p_motor_id: selectedMotor.id,
          p_duration_minutes: duration,
        }
      );

      if (error) throw error;

      setSelectedMotor(null);
      setCheckoutStep(1);
      setDuration(30);

      setNotice({
        type: "success",
        message:
          "Pesanan berhasil dibuat. Menunggu pembayaran.",
      });

      await loadData(true);

      navigate("Riwayat");

    } catch (error) {
      console.error(
        "Create rental error:",
        error
      );

      setNotice({
        type: "error",
        message: getErrorMessage(error),
      });

    } finally {
      setSaving(false);
    }
  }

  // ===========================================
  // SAVE PROFILE
  // ===========================================

  async function handleSaveProfile(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!user || saving || isAdmin) {
      return;
    }

    if (!fullName.trim()) {
      setNotice({
        type: "error",
        message:
          "Nama lengkap tidak boleh kosong.",
      });

      return;
    }

    setSaving(true);

    try {
      const { error } = await supabase
        .from("profiles")
        .update({
          full_name: fullName.trim(),
          phone: phone.trim() || null,
        })
        .eq("id", user.id)
        .select("id")
        .single();

      if (error) throw error;

      await refreshProfile();

      setNotice({
        type: "success",
        message:
          "Profil berhasil diperbarui.",
      });

    } catch (error) {
      setNotice({
        type: "error",
        message: getErrorMessage(error),
      });

    } finally {
      setSaving(false);
    }
  }

  // ===========================================
  // LOGOUT
  // ===========================================

  async function handleLogout() {
    if (saving) return;

    setSaving(true);

    try {
      await logout();

    } catch (error) {
      setNotice({
        type: "error",
        message: getErrorMessage(error),
      });

    } finally {
      setSaving(false);
    }
  }

  // ===========================================
  // STATUS BADGE
  // ===========================================

  function renderStatus(status: string) {
    return (
      <span
        className={
          "vcd-status " +
          getStatusClass(status)
        }
      >
        <span className="vcd-status-dot" />

        {getStatusLabel(status)}
      </span>
    );
  }

  // ===========================================
  // EMPTY STATE
  // ===========================================

  function renderEmpty(
    title: string,
    description: string,
    showButton = false
  ) {
    return (
      <div className="vcd-empty">

        <div className="vcd-empty-icon">
          <Bike size={36} />
        </div>

        <h3>{title}</h3>

        <p>{description}</p>

        {showButton && (
          <button
            type="button"
            className="vcd-primary"
            onClick={() =>
              navigate("Sewa Motor")
            }
          >
            Cari Motor

            <ArrowRight size={18} />
          </button>
        )}

      </div>
    );
  }

  // ===========================================
  // MOTOR CARD
  // ===========================================

  function renderMotorCard(motor: Motor) {
    const motorColor =
      motor.color || "#22c55e";

    const isAvailable =
      motor.status === "available";

    return (
      <article
        key={motor.id}
        className="vcd-motor-card"
      >

        <div
          className="vcd-motor-image"
          style={{
            color: motorColor,
            backgroundColor:
              /^#[0-9a-fA-F]{6}$/.test(
                motorColor
              )
                ? `${motorColor}15`
                : undefined,
          }}
        >

          <div className="vcd-motor-circle" />

          <div className="vcd-motor-status">
            {renderStatus(motor.status)}
          </div>

          {motor.image_url ? (
            <img
              src={motor.image_url}
              alt={motor.name}
              className="vcd-motor-photo"
              loading="lazy"
            />
          ) : (
            <Bike
              size={95}
              strokeWidth={1.4}
              className="vcd-motor-symbol"
            />
          )}

          <span className="vcd-motor-code">
            {motor.code}
          </span>

        </div>

        <div className="vcd-motor-content">

          <h3>{motor.name}</h3>

          <div className="vcd-motor-location">

            <MapPin size={15} />

            <span>{motor.location}</span>

          </div>

          {motor.description && (
            <p className="vcd-motor-description">
              {motor.description}
            </p>
          )}

          <div className="vcd-motor-specs">

            <div>

              <BatteryCharging size={20} />

              <strong>
                {motor.battery}%
              </strong>

              <small>Baterai</small>

            </div>

            <div>

              <Zap size={20} />

              <strong>
                {motor.range_km} km
              </strong>

              <small>Jarak</small>

            </div>

            <div>

              <Gauge size={20} />

              <strong>
                {motor.max_speed} km/h
              </strong>

              <small>Kecepatan</small>

            </div>

          </div>

          <div className="vcd-battery">

            <div className="vcd-battery-label">

              <span>Kapasitas baterai</span>

              <strong>
                {motor.battery}%
              </strong>

            </div>

            <div className="vcd-battery-track">

              <span
                style={{
                  width:
                    `${Math.max(
                      0,
                      Math.min(
                        100,
                        motor.battery
                      )
                    )}%`,

                  background:
                    motor.battery > 50
                      ? "#22c55e"
                      : motor.battery > 20
                      ? "#f59e0b"
                      : "#ef4444",
                }}
              />

            </div>

          </div>

          <div className="vcd-motor-footer">

            <div className="vcd-motor-price">

              <strong>
                {formatRupiah(motor.price)}
              </strong>

              <small>/ 30 menit</small>

            </div>

            <button
              type="button"
              className="vcd-primary"
              disabled={
                !isAvailable ||
                !!activeRental ||
                !!pendingRental
              }
              onClick={() =>
                openRental(motor)
              }
            >

              {isAvailable
                ? "Sewa Motor"
                : "Tidak Tersedia"}

              <ArrowRight size={16} />

            </button>

          </div>

        </div>

      </article>
    );
  }

  // ===========================================
  // ACTIVE RENTAL CARD
  // ===========================================

  function renderActiveRental() {
    if (!activeRental) return null;

    return (
      <section className="vcd-active-rental">

        <div className="vcd-active-info">

          <div className="vcd-active-tag">

            <span />

            PENYEWAAN AKTIF

          </div>

          <h2>
            {getMotorName(
              activeRental.motor_id
            )}
          </h2>

          <p>

            {getMotorCode(
              activeRental.motor_id
            )}

            {" · "}

            {activeRental.duration_minutes}
            {" "}menit

          </p>

          <div className="vcd-active-details">

            <span>

              <Clock size={16} />

              Mulai:{" "}

              {formatDate(
                activeRental.start_time
              )}

            </span>

            <span>

              <Calendar size={16} />

              Selesai:{" "}

              {formatDate(
                activeRental.end_time
              )}

            </span>

          </div>

        </div>

        <div className="vcd-countdown">

          <small>SISA WAKTU PENYEWAAN</small>

          <strong>

            {formatCountdown(
              remainingTime
            )}

          </strong>

          <div className="vcd-rental-progress">

            <span
              style={{
                width: `${rentalProgress}%`,
              }}
            />

          </div>

          <p>

            {remainingTime > 0
              ? "Nikmati perjalananmu bersama VoltRide."
              : "Waktu sewa habis. Menunggu penyelesaian transaksi."}

          </p>

        </div>

      </section>
    );
  }

  // ===========================================
  // PENDING RENTAL
  // ===========================================

  function renderPendingRental() {
  if (!pendingRental) return null;

  return (
    <section className="vcd-qris-card">
      <div className="vcd-qris-heading">
        <div className="vcd-pending-icon">
          <CreditCard size={28} />
        </div>

        <div>
          <h3>Pembayaran QRIS</h3>
          <p>Selesaikan pembayaran penyewaanmu.</p>
        </div>

        {renderStatus(pendingRental.status)}
      </div>

      <div className="vcd-qris-amount">
        <small>Total Pembayaran</small>

        <h2>
          {formatRupiah(pendingRental.total_price)}
        </h2>

        <p>
          {getMotorName(pendingRental.motor_id)}
          {" · "}
          {pendingRental.duration_minutes} menit
        </p>
      </div>

      <div className="vcd-qris-image-wrapper">
        <img
          src="/images/qris.jpg"
          alt="QRIS Pembayaran"
          className="vcd-qris-image"
        />
      </div>

      <div className="vcd-qris-instructions">
        <h4>Cara Pembayaran</h4>

        <ol>
          <li>Buka aplikasi e-wallet atau mobile banking.</li>
          <li>Scan QRIS yang tersedia.</li>
          <li>Pastikan nama merchant PYY STORE - GAME.</li>
          <li>Masukkan nominal sesuai total pembayaran.</li>
          <li>Simpan bukti transaksi pembayaran.</li>
        </ol>
      </div>

      <div className="vcd-payment-info">
        <AlertCircle size={20} />

        <p>
          Penyewaan akan dimulai setelah pembayaran
          berhasil diverifikasi oleh administrator.
        </p>
      </div>

      <a
        href="/images/qris.jpg"
        download="qris.jpg"
        className="vcd-primary vcd-full"
      >
        Simpan QRIS
      </a>

      <button
        type="button"
        className="vcd-secondary vcd-full"
        disabled={refreshing}
        onClick={() => void loadData(true)}
      >
        <RefreshCw
          size={18}
          className={refreshing ? "vcd-spin" : ""}
        />

        Cek Status Pembayaran
      </button>
    </section>
  );
}

  // ===========================================
  // RENTAL TABLE
  // ===========================================

  function renderRentalTable(
    items: Rental[]
  ) {
    if (items.length === 0) {
      return renderEmpty(
        "Belum ada riwayat penyewaan",
        "Mulai perjalanan pertamamu dengan motor listrik VoltRide.",
        true
      );
    }

    return (
      <div className="vcd-table-wrapper">

        <table className="vcd-table">

          <thead>

            <tr>
              <th>Motor Listrik</th>
              <th>Durasi</th>
              <th>Waktu Mulai</th>
              <th>Waktu Selesai</th>
              <th>Total Harga</th>
              <th>Status</th>
            </tr>

          </thead>

          <tbody>

            {items.map((rental) => (
              <tr key={rental.id}>

                <td>

                  <div className="vcd-table-motor">

                    <div className="vcd-table-motor-icon">

                      <Bike size={23} />

                    </div>

                    <div>

                      <strong>

                        {getMotorName(
                          rental.motor_id
                        )}

                      </strong>

                      <small>

                        #{rental.id.slice(0, 8)}

                      </small>

                    </div>

                  </div>

                </td>

                <td>

                  {rental.duration_minutes}
                  {" "}menit

                </td>

                <td>

                  {formatDate(
                    rental.start_time
                  )}

                </td>

                <td>

                  {formatDate(
                    rental.end_time
                  )}

                </td>

                <td>

                  <strong className="vcd-price-text">

                    {formatRupiah(
                      rental.total_price
                    )}

                  </strong>

                </td>

                <td>

                  {renderStatus(
                    rental.status
                  )}

                </td>

              </tr>
            ))}

          </tbody>

        </table>

      </div>
    );
  }

  // ===========================================
  // DASHBOARD VIEW
  // ===========================================

  function renderDashboard() {
    const stats = [
      {
        title: "Total Penyewaan",
        value: totalRentals,
        description:
          "Seluruh aktivitas penyewaan",
        icon: History,
        color: "green",
      },
      {
        title: "Motor Tersedia",
        value: availableMotors.length,
        description:
          "Siap untuk perjalananmu",
        icon: Bike,
        color: "blue",
      },
      {
        title: "Nilai Sewa Selesai",
        value: formatRupiah(
          totalRentalValue
        ),
        description:
          "Total nilai penyewaan selesai",
        icon: Wallet,
        color: "purple",
      },
      {
        title: "Waktu Berkendara",
        value: `${totalHours} Jam`,
        description:
          "Total durasi sewa selesai",
        icon: Clock,
        color: "orange",
      },
    ];

    return (
      <>

        {/* WELCOME */}

        <section className="vcd-welcome">

          <div>

            <span className="vcd-section-label">
              CUSTOMER DASHBOARD
            </span>

            <h2>

              Halo, {customerName.split(" ")[0]}!

            </h2>

            <p>

              Siap memulai perjalanan yang
              lebih ramah lingkungan hari ini?

            </p>

          </div>

          <div className="vcd-date-badge">

            <Calendar size={17} />

            {new Intl.DateTimeFormat(
              "id-ID",
              {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric",
              }
            ).format(new Date())}

          </div>

        </section>

        {/* HERO */}

        <section className="vcd-hero">

          <div className="vcd-hero-content">

            <div className="vcd-hero-tag">

              <Zap size={15} />

              THE FUTURE IS ELECTRIC

            </div>

            <h2>

              Ride smarter.

              <br />

              <span>Go greener.</span>

            </h2>

            <p>

              Jelajahi kota dengan motor listrik
              yang praktis, nyaman, dan ramah
              lingkungan bersama VoltRide.

            </p>

            <button
              type="button"
              className="vcd-primary"
              onClick={() =>
                navigate("Sewa Motor")
              }
            >

              <Bike size={20} />

              Sewa Motor Sekarang

              <ArrowRight size={18} />

            </button>

            <div className="vcd-hero-features">

              <span>

                <Leaf size={16} />

                Eco Friendly

              </span>

              <span>

                <Zap size={16} />

                Electric Mobility

              </span>

              <span>

                <ShieldCheck size={16} />

                Easy Booking

              </span>

            </div>

          </div>

          <div className="vcd-hero-art">

            <div className="vcd-hero-ring ring-one" />

            <div className="vcd-hero-ring ring-two" />

            <div className="vcd-hero-ring ring-three" />

            <div className="vcd-hero-bike">

              <Bike
                size={165}
                strokeWidth={1.4}
              />

            </div>

            <div className="vcd-floating-icon floating-one">

              <Zap size={26} />

            </div>

            <div className="vcd-floating-icon floating-two">

              <Leaf size={24} />

            </div>

          </div>

        </section>

        {/* STATISTICS */}

        <section className="vcd-stats">

          {stats.map((stat) => {
            const Icon = stat.icon;

            return (
              <article
                key={stat.title}
                className="vcd-stat-card"
              >

                <div className="vcd-stat-top">

                  <div
                    className={
                      "vcd-stat-icon " +
                      stat.color
                    }
                  >

                    <Icon size={23} />

                  </div>

                  <ArrowUpRight
                    size={18}
                    className="vcd-stat-arrow"
                  />

                </div>

                <p>{stat.title}</p>

                <strong>{stat.value}</strong>

                <small>
                  {stat.description}
                </small>

              </article>
            );
          })}

        </section>

        {renderActiveRental()}

        {renderPendingRental()}

        {/* RECOMMENDED MOTORS */}

        <section className="vcd-section-heading">

          <div>

            <span className="vcd-section-label">
              EXPLORE OUR FLEET
            </span>

            <h2>Motor Tersedia</h2>

            <p>

              Pilih kendaraan listrik
              untuk perjalanan berikutnya.

            </p>

          </div>

          <button
            type="button"
            className="vcd-text-button"
            onClick={() =>
              navigate("Sewa Motor")
            }
          >

            Lihat Semua

            <ArrowRight size={18} />

          </button>

        </section>

        {availableMotors.length > 0 ? (

          <section className="vcd-motor-grid">

            {availableMotors
              .slice(0, 3)
              .map(renderMotorCard)}

          </section>

        ) : (

          renderEmpty(
            "Belum ada motor tersedia",
            "Silakan cek kembali ketersediaan kendaraan nanti."
          )

        )}

        {/* RECENT RENTALS */}

        <section className="vcd-panel">

          <div className="vcd-panel-heading">

            <div>

              <span className="vcd-section-label">
                RECENT ACTIVITY
              </span>

              <h3>Riwayat Terbaru</h3>

              <p>

                Aktivitas penyewaan
                terakhir kamu.

              </p>

            </div>

            <button
              type="button"
              className="vcd-text-button"
              onClick={() =>
                navigate("Riwayat")
              }
            >

              Lihat Semua

              <ArrowRight size={17} />

            </button>

          </div>

          {renderRentalTable(
            rentals.slice(0, 5)
          )}

        </section>

      </>
    );
  }

  // ===========================================
  // MOTOR CATALOG VIEW
  // ===========================================

  function renderCatalog() {
    return (
      <>

        <section className="vcd-section-heading">

          <div>

            <span className="vcd-section-label">
              ELECTRIC MOTOR CATALOG
            </span>

            <h2>Sewa Motor Listrik</h2>

            <p>

              Temukan kendaraan yang sesuai
              dengan kebutuhan perjalananmu.

            </p>

          </div>

          <div className="vcd-count-badge">

            <Bike size={19} />

            {availableMotors.length}
            {" "}Motor Tersedia

          </div>

        </section>

        {/* RENTAL INFORMATION */}

        <section className="vcd-rental-banner">

          <div className="vcd-rental-banner-icon">

            <Zap size={28} />

          </div>

          <div>

            <strong>

              Perjalanan Fleksibel,
              Lebih Ramah Lingkungan.

            </strong>

            <p>

              Sewa mulai dari 30 menit
              hingga maksimal 2 jam.

            </p>

          </div>

          <div className="vcd-rental-banner-duration">

            <strong>30–120</strong>

            <small>Menit penyewaan</small>

          </div>

        </section>

        {renderActiveRental()}

        {renderPendingRental()}

        {/* SEARCH AND FILTER */}

        <div className="vcd-toolbar">

          <div className="vcd-search">

            <Search size={19} />

            <input
              type="text"
              placeholder="Cari motor, kode, atau lokasi..."
              value={search}
              onChange={(event) =>
                setSearch(
                  event.target.value
                )
              }
            />

            {search && (
              <button
                type="button"
                aria-label="Hapus pencarian"
                onClick={() =>
                  setSearch("")
                }
              >

                <X size={17} />

              </button>
            )}

          </div>

          <div className="vcd-filter-group">

            <button
              type="button"
              className={
                "vcd-secondary " +
                (motorFilter === "all"
                  ? "selected"
                  : "")
              }
              onClick={() =>
                setMotorFilter("all")
              }
            >

              Semua Motor

            </button>

            <button
              type="button"
              className={
                "vcd-secondary " +
                (motorFilter === "available"
                  ? "selected"
                  : "")
              }
              onClick={() =>
                setMotorFilter("available")
              }
            >

              Tersedia

            </button>

            <button
              type="button"
              className={
                "vcd-secondary " +
                (motorFilter === "rented"
                  ? "selected"
                  : "")
              }
              onClick={() =>
                setMotorFilter("rented")
              }
            >

              Disewa

            </button>

          </div>

          <button
            type="button"
            className="vcd-icon-button"
            title="Refresh data"
            disabled={refreshing}
            onClick={() => {
              void loadData(true);
            }}
          >

            <RefreshCw
              size={19}
              className={
                refreshing
                  ? "vcd-spin"
                  : ""
              }
            />

          </button>

        </div>

        <p className="vcd-result-info">

          Menampilkan {filteredMotors.length}
          {" "}dari {motors.length} kendaraan.

        </p>

        {filteredMotors.length > 0 ? (

          <section className="vcd-motor-grid">

            {filteredMotors.map(
              renderMotorCard
            )}

          </section>

        ) : (

          renderEmpty(
            "Motor tidak ditemukan",
            "Coba gunakan kata kunci atau filter yang berbeda."
          )

        )}

      </>
    );
  }

  // ===========================================
  // RENTAL HISTORY VIEW
  // ===========================================

  function renderHistory() {
    return (
      <>

        <section className="vcd-section-heading">

          <div>

            <span className="vcd-section-label">
              MY RENTAL ACTIVITY
            </span>

            <h2>Riwayat Penyewaan</h2>

            <p>

              Lihat seluruh transaksi dan
              aktivitas penyewaan motor kamu.

            </p>

          </div>

          <button
            type="button"
            className="vcd-secondary"
            disabled={refreshing}
            onClick={() => {
              void loadData(true);
            }}
          >

            <RefreshCw
              size={17}
              className={
                refreshing
                  ? "vcd-spin"
                  : ""
              }
            />

            Refresh Data

          </button>

        </section>

        {/* HISTORY SUMMARY */}

        <section className="vcd-history-summary">

          <article className="vcd-history-stat">

            <History size={25} />

            <div>

              <small>Total Penyewaan</small>

              <strong>{totalRentals}</strong>

            </div>

          </article>

          <article className="vcd-history-stat">

            <Clock size={25} />

            <div>

              <small>Berlangsung</small>

              <strong>

                {rentals.filter(
                  (rental) =>
                    rental.status === "active"
                ).length}

              </strong>

            </div>

          </article>

          <article className="vcd-history-stat">

            <CheckCircle2 size={25} />

            <div>

              <small>Selesai</small>

              <strong>

                {completedRentals.length}

              </strong>

            </div>

          </article>

          <article className="vcd-history-stat">

            <Wallet size={25} />

            <div>

              <small>Nilai Sewa Selesai</small>

              <strong>

                {formatRupiah(
                  totalRentalValue
                )}

              </strong>

            </div>

          </article>

        </section>

        {renderActiveRental()}

        {renderPendingRental()}

        <section className="vcd-panel">

          <div className="vcd-panel-heading">

            <div>

              <h3>Semua Transaksi</h3>

              <p>

                {filteredRentals.length}
                {" "}transaksi ditemukan.

              </p>

            </div>

            <div className="vcd-filter">

              <select
                value={historyFilter}
                onChange={(event) =>
                  setHistoryFilter(
                    event.target.value
                  )
                }
              >

                <option value="all">
                  Semua Status
                </option>

                <option value="active">
                  Berlangsung
                </option>

                <option value="pending">
                  Menunggu Pembayaran
                </option>

                <option value="completed">
                  Selesai
                </option>

                <option value="cancelled">
                  Dibatalkan
                </option>

              </select>

            </div>

          </div>

          {renderRentalTable(
            filteredRentals
          )}

        </section>

      </>
    );
  }

  // ===========================================
  // PROFILE VIEW
  // ===========================================

  function renderProfile() {
    return (
      <>

        <section className="vcd-section-heading">

          <div>

            <span className="vcd-section-label">
              MY ACCOUNT
            </span>

            <h2>Profil Saya</h2>

            <p>

              Kelola informasi pribadi
              dan preferensi akun VoltRide.

            </p>

          </div>

        </section>

        <section className="vcd-profile-layout">

          {/* PROFILE SUMMARY */}

          <article className="vcd-panel vcd-profile-card">

            <div className="vcd-profile-cover">

              <div className="vcd-profile-cover-decoration" />

              <Zap size={85} />

            </div>

            <div className="vcd-profile-card-content">

              <div className="vcd-avatar vcd-avatar-xl">

                {getInitial(customerName)}

              </div>

              <h2>{customerName}</h2>

              <p>{customerEmail}</p>

              <span className="vcd-member-badge">

                <ShieldCheck size={15} />

                VoltRide Member

              </span>

              <div className="vcd-profile-stats">

                <div>

                  <strong>{totalRentals}</strong>

                  <small>Total Sewa</small>

                </div>

                <div>

                  <strong>{totalHours}h</strong>

                  <small>Waktu Berkendara</small>

                </div>

              </div>

              <div className="vcd-profile-info">

                <div>

                  <Mail size={18} />

                  <span>{customerEmail}</span>

                </div>

                <div>

                  <Phone size={18} />

                  <span>

                    {profile?.phone ||
                      "Belum diatur"}

                  </span>

                </div>

                <div>

                  <User size={18} />

                  <span>Customer Account</span>

                </div>

              </div>

            </div>

          </article>

          {/* PROFILE DETAILS */}

          <div className="vcd-profile-details">

            <article className="vcd-panel">

              <div className="vcd-panel-heading">

                <div>

                  <h3>Informasi Pribadi</h3>

                  <p>

                    Perbarui informasi
                    akun kamu.

                  </p>

                </div>

                <User size={23} />

              </div>

              <form onSubmit={handleSaveProfile}>

                <div className="vcd-form-group">

                  <label htmlFor="customer-name">
                    Nama Lengkap
                  </label>

                  <div className="vcd-input-wrapper">

                    <User size={18} />

                    <input
                      id="customer-name"
                      type="text"
                      value={fullName}
                      required
                      onChange={(event) =>
                        setFullName(
                          event.target.value
                        )
                      }
                    />

                  </div>

                </div>

                <div className="vcd-form-group">

                  <label htmlFor="customer-email">
                    Email
                  </label>

                  <div className="vcd-input-wrapper">

                    <Mail size={18} />

                    <input
                      id="customer-email"
                      type="email"
                      value={customerEmail}
                      disabled
                    />

                  </div>

                  <small>

                    Email tidak dapat diubah
                    melalui halaman ini.

                  </small>

                </div>

                <div className="vcd-form-group">

                  <label htmlFor="customer-phone">
                    Nomor Telepon
                  </label>

                  <div className="vcd-input-wrapper">

                    <Phone size={18} />

                    <input
                      id="customer-phone"
                      type="tel"
                      placeholder="08xxxxxxxxxx"
                      value={phone}
                      onChange={(event) =>
                        setPhone(
                          event.target.value
                        )
                      }
                    />

                  </div>

                </div>

                <div className="vcd-form-actions">

                  <button
                    type="button"
                    className="vcd-secondary"
                    disabled={saving}
                    onClick={() => {
                      setFullName(
                        profile?.full_name || ""
                      );

                      setPhone(
                        profile?.phone || ""
                      );
                    }}
                  >

                    Reset

                  </button>

                  <button
                    type="submit"
                    className="vcd-primary"
                    disabled={saving}
                  >

                    {saving ? (

                      <Loader2
                        size={17}
                        className="vcd-spin"
                      />

                    ) : (

                      <Save size={17} />

                    )}

                    Simpan Perubahan

                  </button>

                </div>

              </form>

            </article>

            {/* PREFERENCES */}

            <article className="vcd-panel">

              <div className="vcd-panel-heading">

                <div>

                  <h3>Preferensi Tampilan</h3>

                  <p>

                    Sesuaikan pengalaman
                    menggunakan VoltRide.

                  </p>

                </div>

                <Settings size={22} />

              </div>

              <div className="vcd-preference-row">

                <div className="vcd-preference-icon">

                  {theme === "dark" ? (

                    <Moon size={23} />

                  ) : (

                    <Sun size={23} />

                  )}

                </div>

                <div className="vcd-preference-info">

                  <strong>Dark Mode</strong>

                  <small>

                    Gunakan tema gelap VoltRide.

                  </small>

                </div>

                <button
                  type="button"
                  role="switch"
                  aria-label="Dark mode"
                  aria-checked={theme === "dark"}
                  className={
                    "vcd-switch " +
                    (theme === "dark"
                      ? "active"
                      : "")
                  }
                  onClick={toggleTheme}
                >

                  <span />

                </button>

              </div>

            </article>

            {/* LOGOUT */}

            <article className="vcd-panel vcd-danger-panel">

              <div>

                <h3>Keluar dari Akun</h3>

                <p>

                  Akhiri sesi VoltRide
                  pada perangkat ini.

                </p>

              </div>

              <button
                type="button"
                className="vcd-danger-button"
                onClick={() =>
                  setLogoutOpen(true)
                }
              >

                <LogOut size={18} />

                Logout

              </button>

            </article>

          </div>

        </section>

      </>
    );
  }

  // ===========================================
  // RENTAL CHECKOUT MODAL
  // ===========================================

  function renderRentalModal() {
    if (!selectedMotor) return null;

    return (
      <div
        className="vcd-modal-overlay"
        onClick={closeRental}
      >

        <section
          className="vcd-modal vcd-rental-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="rental-modal-title"
          onClick={(event) =>
            event.stopPropagation()
          }
        >

          <div className="vcd-modal-heading">

            <div>

              <span className="vcd-section-label">
                RENTAL CHECKOUT
              </span>

              <h2 id="rental-modal-title">

                {checkoutStep === 1
                  ? "Sewa Motor Listrik"
                  : "Konfirmasi Pesanan"}

              </h2>

              <p>

                {checkoutStep === 1
                  ? "Pilih durasi perjalananmu."
                  : "Periksa kembali detail penyewaan."}

              </p>

            </div>

            <button
              type="button"
              className="vcd-icon-button"
              disabled={saving}
              aria-label="Tutup checkout"
              onClick={closeRental}
            >

              <X size={23} />

            </button>

          </div>

          {/* CHECKOUT STEPS */}

          <div className="vcd-checkout-steps">

            <div
              className={
                "vcd-checkout-step " +
                (checkoutStep === 1
                  ? "active"
                  : "completed")
              }
            >

              <span>

                {checkoutStep === 2 ? (

                  <CheckCircle2 size={17} />

                ) : (

                  "1"

                )}

              </span>

              Durasi Sewa

            </div>

            <div className="vcd-step-line" />

            <div
              className={
                "vcd-checkout-step " +
                (checkoutStep === 2
                  ? "active"
                  : "")
              }
            >

              <span>2</span>

              Konfirmasi

            </div>

          </div>

          {/* SELECTED MOTOR */}

          <div className="vcd-modal-motor">

            <div
              className="vcd-modal-motor-image"
              style={{
                color:
                  selectedMotor.color ||
                  "#22c55e",
              }}
            >

              {selectedMotor.image_url ? (

                <img
                  src={selectedMotor.image_url}
                  alt={selectedMotor.name}
                />

              ) : (

                <Bike size={52} />

              )}

            </div>

            <div>

              <h3>{selectedMotor.name}</h3>

              <p>{selectedMotor.code}</p>

              <small>

                <MapPin size={14} />

                {selectedMotor.location}

              </small>

            </div>

          </div>

          {checkoutStep === 1 ? (

            <>

              <div className="vcd-field-label">

                Durasi Penyewaan

              </div>

              <p className="vcd-field-description">

                Minimal 30 menit,
                maksimal 120 menit.

              </p>

              <div className="vcd-duration">

                <button
                  type="button"
                  disabled={duration <= 30}
                  aria-label="Kurangi durasi"
                  onClick={decreaseDuration}
                >

                  <Minus size={21} />

                </button>

                <div>

                  <strong>{duration}</strong>

                  <small>Menit</small>

                </div>

                <button
                  type="button"
                  disabled={duration >= 120}
                  aria-label="Tambah durasi"
                  onClick={increaseDuration}
                >

                  <Plus size={21} />

                </button>

              </div>

              <div className="vcd-duration-options">

                {[30, 60, 90, 120].map(
                  (minutes) => (
                    <button
                      type="button"
                      key={minutes}
                      className={
                        duration === minutes
                          ? "active"
                          : ""
                      }
                      onClick={() =>
                        setDuration(minutes)
                      }
                    >

                      {minutes} Menit

                    </button>
                  )
                )}

              </div>

              <div className="vcd-summary">

                <div>

                  <span>Harga per 30 menit</span>

                  <strong>

                    {formatRupiah(
                      selectedMotor.price
                    )}

                  </strong>

                </div>

                <div>

                  <span>Durasi penyewaan</span>

                  <strong>

                    {duration} menit

                  </strong>

                </div>

                <div className="vcd-summary-total">

                  <span>Total Pembayaran</span>

                  <strong>

                    {formatRupiah(totalPrice)}

                  </strong>

                </div>

              </div>

              <button
                type="button"
                className="vcd-primary vcd-full"
                onClick={() =>
                  setCheckoutStep(2)
                }
              >

                Lanjutkan

                <ArrowRight size={19} />

              </button>

            </>

          ) : (

            <>

              <div className="vcd-payment">

                <div className="vcd-payment-icon">

                  <CreditCard size={38} />

                </div>

                <h3>Detail Pembayaran</h3>

                <p>

                  Buat pesanan terlebih dahulu.
                  Penyewaan akan dimulai setelah
                  pembayaran diverifikasi.

                </p>

                <div className="vcd-payment-amount">

                  <small>TOTAL PEMBAYARAN</small>

                  <h2>

                    {formatRupiah(totalPrice)}

                  </h2>

                </div>

              </div>

              <div className="vcd-summary">

                <div>

                  <span>Nama Customer</span>

                  <strong>{customerName}</strong>

                </div>

                <div>

                  <span>Motor Listrik</span>

                  <strong>

                    {selectedMotor.name}

                  </strong>

                </div>

                <div>

                  <span>Durasi</span>

                  <strong>

                    {duration} menit

                  </strong>

                </div>

                <div>

                  <span>Status Pesanan</span>

                  <strong>

                    Menunggu Pembayaran

                  </strong>

                </div>

              </div>

              <div className="vcd-payment-info">

                <AlertCircle size={20} />

                <p>

                  Pembuatan pesanan tidak
                  otomatis menandai pembayaran
                  sebagai berhasil.

                </p>

              </div>

              <button
                type="button"
                className="vcd-primary vcd-full"
                disabled={saving}
                onClick={handleCreateRental}
              >

                {saving ? (

                  <Loader2
                    size={19}
                    className="vcd-spin"
                  />

                ) : (

                  <CheckCircle2 size={19} />

                )}

                {saving
                  ? "Membuat Pesanan..."
                  : "Konfirmasi Pesanan"}

              </button>

              <button
                type="button"
                className="vcd-secondary vcd-full"
                disabled={saving}
                onClick={() =>
                  setCheckoutStep(1)
                }
              >

                Kembali

              </button>

            </>
          )}

          {notice?.type === "error" && (

            <div
              className="vcd-notice error"
              role="alert"
            >

              <AlertCircle size={19} />

              <span>{notice.message}</span>

            </div>

          )}

        </section>

      </div>
    );
  }

  // ===========================================
  // LOGOUT MODAL
  // ===========================================

  function renderLogoutModal() {
    if (!logoutOpen) return null;

    return (
      <div className="vcd-modal-overlay">

        <section
          className="vcd-modal vcd-confirm-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="logout-title"
        >

          <div className="vcd-confirm-icon danger">

            <LogOut size={32} />

          </div>

          <h2 id="logout-title">

            Keluar dari VoltRide?

          </h2>

          <p>

            Kamu akan keluar dari akun
            dan kembali ke halaman login.

          </p>

          {activeRental && (

            <div className="vcd-warning-box">

              <AlertCircle size={19} />

              <span>

                Penyewaan aktif akan tetap
                berjalan meskipun kamu logout.

              </span>

            </div>

          )}

          <div className="vcd-modal-actions">

            <button
              type="button"
              className="vcd-secondary"
              disabled={saving}
              onClick={() =>
                setLogoutOpen(false)
              }
            >

              Batal

            </button>

            <button
              type="button"
              className="vcd-danger-button"
              disabled={saving}
              onClick={handleLogout}
            >

              {saving ? (

                <Loader2
                  size={18}
                  className="vcd-spin"
                />

              ) : (

                <LogOut size={18} />

              )}

              Ya, Logout

            </button>

          </div>

        </section>

      </div>
    );
  }

  // ===========================================
  // ACCESS PROTECTION
  // ===========================================

  if (
    !user ||
    !profile ||
    isAdmin ||
    profile.role !== "customer"
  ) {
    return (
      <main className="vcd-access-denied">

        <ShieldCheck size={48} />

        <h1>Akses Ditolak</h1>

        <p>

          Halaman ini hanya dapat diakses
          oleh customer VoltRide.

        </p>

      </main>
    );
  }

  // ===========================================
  // MAIN CUSTOMER LAYOUT
  // ===========================================

  return (
    <div
      className={
        `vcd-app ${theme} ` +
        (sidebarOpen
          ? "sidebar-expanded"
          : "sidebar-collapsed")
      }
    >

      {/* ANIMATED BACKGROUND */}

      <div
        className="vcd-background"
        aria-hidden="true"
      >

        <div className="vcd-background-orb orb-one" />

        <div className="vcd-background-orb orb-two" />

        <div className="vcd-background-orb orb-three" />

        <div className="vcd-background-grid" />

        <div className="vcd-particles">

          {Array.from({
            length: 12,
          }).map((_, index) => (

            <span
              key={index}
              style={{
                left:
                  `${(index * 17 + 8) % 100}%`,

                top:
                  `${(index * 23 + 12) % 100}%`,

                animationDelay:
                  `${index * 0.7}s`,

                animationDuration:
                  `${8 + index % 5}s`,
              }}
            />

          ))}

        </div>

      </div>

      {/* MOBILE OVERLAY */}

      {mobileSidebarOpen && (

        <div
          className="vcd-overlay"
          onClick={() =>
            setMobileSidebarOpen(false)
          }
        />

      )}

      {/* SIDEBAR */}

      <aside
        className={
          "vcd-sidebar " +
          (sidebarOpen
            ? "expanded "
            : "collapsed ") +
          (mobileSidebarOpen
            ? "open"
            : "")
        }
      >

        <div className="vcd-brand">

          <div className="vcd-logo">

            <Zap
              size={25}
              fill="currentColor"
            />

          </div>

          <div className="vcd-brand-text">

            <strong>

              volt<span>ride.</span>

            </strong>

            <small>Electric Mobility</small>

          </div>

          <button
            type="button"
            className="vcd-mobile-close"
            aria-label="Tutup sidebar"
            onClick={() =>
              setMobileSidebarOpen(false)
            }
          >

            <X size={22} />

          </button>

        </div>

        <div className="vcd-sidebar-section">

          <span className="vcd-menu-label">

            MAIN MENU

          </span>

          <nav className="vcd-nav">

            {customerMenus.map((menu) => {
              const Icon = menu.icon;

              return (
                <button
                  type="button"
                  key={menu.name}
                  title={menu.name}
                  className={
                    view === menu.name
                      ? "active"
                      : ""
                  }
                  onClick={() =>
                    navigate(menu.name)
                  }
                >

                  <Icon size={21} />

                  <span>{menu.name}</span>

                  {view === menu.name && (

                    <ChevronRight
                      size={16}
                      className="vcd-nav-chevron"
                    />

                  )}

                </button>
              );
            })}

          </nav>

        </div>

        {/* SIDEBAR BOTTOM */}

        <div className="vcd-sidebar-bottom">

          <div className="vcd-eco-card">

            <div className="vcd-eco-decoration" />

            <div className="vcd-eco-icon">

              <Leaf size={24} />

            </div>

            <span className="vcd-section-label">

              GO GREEN

            </span>

            <h3>Ride the Future.</h3>

            <p>

              Satu perjalanan kecil
              untuk masa depan yang
              lebih hijau.

            </p>

            <div className="vcd-eco-footer">

              <span>Electric Mobility</span>

              <ArrowUpRight size={16} />

            </div>

          </div>

          <div className="vcd-sidebar-footer">

            <span className="vcd-system-dot" />

            <span>VoltRide Customer</span>

            <small>v1.0</small>

          </div>

        </div>

      </aside>

      {/* MAIN CONTENT */}

      <main className="vcd-main">

        {/* HEADER */}

        <header className="vcd-header">

          <div className="vcd-header-left">

            <button
              type="button"
              className="vcd-icon-button vcd-menu-toggle"
              aria-label="Toggle sidebar"
              onClick={toggleSidebar}
            >

              <Menu size={23} />

            </button>

            <div className="vcd-header-divider" />

            <div className="vcd-header-title">

              <h1>{view}</h1>

              <p>{pageDescriptions[view]}</p>

            </div>

          </div>

          <div className="vcd-header-actions">

            <button
              type="button"
              className="vcd-icon-button vcd-notification-button"
              title="Status penyewaan"
              aria-label="Lihat status penyewaan"
              onClick={() =>
                navigate("Riwayat")
              }
            >

              <Bell size={21} />

              {(activeRental ||
                pendingRental) && (

                <span className="vcd-notification-dot" />

              )}

            </button>

            <button
              type="button"
              className="vcd-icon-button vcd-theme-button"
              title="Ganti tema"
              aria-label="Ganti tema"
              onClick={toggleTheme}
            >

              {theme === "dark" ? (

                <Sun size={21} />

              ) : (

                <Moon size={21} />

              )}

            </button>

            <div className="vcd-header-divider" />

            {/* PROFILE DROPDOWN */}

            <div
            className="vcd-profile-dropdown"
            ref={profileRef}
            >
            {/* PROFILE TRIGGER */}

            <button
                type="button"
                className={
                "vcd-profile-trigger " +
                (profileOpen ? "active" : "")
                }
                onClick={() =>
                setProfileOpen((previous) => !previous)
                }
                aria-expanded={profileOpen}
                aria-label="Buka menu profil"
            >
                <div className="vcd-avatar">
                {getInitial(customerName)}
                </div>

                <div className="vcd-profile-trigger-info">
                <strong>{customerName}</strong>
                <small>Customer</small>
                </div>

                <ChevronDown
                size={17}
                className={profileOpen ? "rotate" : ""}
                />
            </button>

            {/* PROFILE MENU */}

            {profileOpen && (
                <div className="vcd-dropdown-menu">

                {/* ACCOUNT INFORMATION */}

                <div className="vcd-dropdown-header">

                    <div className="vcd-avatar large">
                    {getInitial(customerName)}
                    </div>

                    <div className="vcd-dropdown-account">

                    <strong>{customerName}</strong>

                    <small>{customerEmail}</small>

                    <span className="vcd-member-badge">
                        <ShieldCheck size={13} />
                        VoltRide Member
                    </span>

                    </div>

                </div>

                <div className="vcd-dropdown-divider" />

                {/* PROFILE BUTTON */}

                <button
                    type="button"
                    className="vcd-dropdown-item"
                    onClick={() => navigate("Profil")}
                >
                    <div className="vcd-dropdown-icon">
                    <User size={19} />
                    </div>

                    <div className="vcd-dropdown-text">
                    <strong>Profil Saya</strong>
                    </div>

                    <ChevronRight
                    size={16}
                    className="vcd-dropdown-arrow"
                    />
                </button>

                {/* THEME BUTTON */}

                <button
                    type="button"
                    className="vcd-dropdown-item"
                    onClick={toggleTheme}
                >
                    <div className="vcd-dropdown-icon">

                    {theme === "dark" ? (
                        <Sun size={19} />
                    ) : (
                        <Moon size={19} />
                    )}

                    </div>

                    <div className="vcd-dropdown-text">

                    <strong>
                        {theme === "dark"
                        ? "Mode Terang"
                        : "Mode Gelap"}
                    </strong>

                    </div>

                    <ChevronRight
                    size={16}
                    className="vcd-dropdown-arrow"
                    />
                </button>

                <div className="vcd-dropdown-divider" />

                {/* LOGOUT BUTTON */}

                <button
                    type="button"
                    className="vcd-dropdown-item danger"
                    onClick={() => {
                    setProfileOpen(false);
                    setLogoutOpen(true);
                    }}
                >
                    <div className="vcd-dropdown-icon">
                    <LogOut size={19} />
                    </div>

                    <div className="vcd-dropdown-text">
                    <strong>Keluar</strong>
                    </div>
                </button>

                </div>
            )}
            </div>

          </div>

        </header>

        {/* PAGE CONTENT */}

        <div className="vcd-content">

          {notice && (

            <div
              role="status"
              className={
                "vcd-notice " +
                notice.type
              }
            >

              {notice.type === "success" ? (

                <CheckCircle2 size={21} />

              ) : (

                <AlertCircle size={21} />

              )}

              <span>{notice.message}</span>

              <button
                type="button"
                aria-label="Tutup notifikasi"
                onClick={() =>
                  setNotice(null)
                }
              >

                <X size={18} />

              </button>

            </div>

          )}

          {/* LOADING STATE */}

          {loading ? (

            <div className="vcd-loading">

              <div className="vcd-loading-icon">

                <Loader2
                  size={36}
                  className="vcd-spin"
                />

              </div>

              <h3>Memuat Dashboard</h3>

              <p>

                Mengambil data dari Supabase...

              </p>

            </div>

          ) : dataError ? (

            <div className="vcd-empty">

              <div className="vcd-empty-icon">

                <AlertCircle size={32} />

              </div>

              <h3>Gagal Memuat Data</h3>

              <p>{dataError}</p>

              <button
                type="button"
                className="vcd-primary"
                onClick={() => {
                  void loadData();
                }}
              >

                <RefreshCw size={18} />

                Coba Lagi

              </button>

            </div>

          ) : (

            <div
              key={view}
              className="vcd-page-transition"
            >

              {view === "Dashboard" &&
                renderDashboard()}

              {view === "Sewa Motor" &&
                renderCatalog()}

              {view === "Riwayat" &&
                renderHistory()}

              {view === "Profil" &&
                renderProfile()}

            </div>

          )}

          {/* FOOTER */}

          <footer className="vcd-footer">

            <span>

              © {new Date().getFullYear()}
              {" "}VoltRide.
              All rights reserved.

            </span>

            <span>

              <Leaf size={15} />

              Smart Electric Mobility

            </span>

          </footer>

        </div>

      </main>

      {/* MODALS */}

      {renderRentalModal()}

      {renderLogoutModal()}

    </div>
  );
}