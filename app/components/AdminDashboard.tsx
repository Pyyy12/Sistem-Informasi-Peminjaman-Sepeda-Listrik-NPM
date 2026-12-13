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
  LayoutDashboard,
  Bike,
  Users,
  History,
  Wallet,
  Menu,
  X,
  Sun,
  Moon,
  ChevronDown,
  ChevronRight,
  LogOut,
  User,
  Plus,
  Search,
  Pencil,
  Trash2,
  BatteryCharging,
  Gauge,
  MapPin,
  ArrowUpRight,
  ArrowRight,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Leaf,
  Clock,
  Mail,
  Phone,
  Settings,
  Loader2,
  Calendar,
  Image as ImageIcon,
  Save,
  Activity,
  TrendingUp,
} from "lucide-react";

import {
  supabase,
  formatRupiah,
} from "../../lib/supabase";

import { useAuth } from "./AuthGuard";

// =============================================
// TYPES
// =============================================

type AdminView =
  | "Dashboard"
  | "Kelola Motor"
  | "Data Penyewaan"
  | "Data Customer"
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

interface Customer {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  role: string;
  created_at: string;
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
  created_at?: string;
}

interface MotorForm {
  code: string;
  name: string;
  description: string;
  image_url: string;
  battery: number;
  range_km: number;
  max_speed: number;
  location: string;
  price: number;
  color: string;
  status: string;
}

interface Notice {
  type: "success" | "error";
  message: string;
}

// =============================================
// DEFAULT MOTOR FORM
// =============================================

const defaultMotorForm: MotorForm = {
  code: "",
  name: "",
  description: "",
  image_url: "",
  battery: 100,
  range_km: 60,
  max_speed: 50,
  location: "",
  price: 50000,
  color: "#22c55e",
  status: "available",
};

// =============================================
// MENU
// =============================================

const adminMenus = [
  {
    name: "Dashboard" as AdminView,
    icon: LayoutDashboard,
  },
  {
    name: "Kelola Motor" as AdminView,
    icon: Bike,
  },
  {
    name: "Data Penyewaan" as AdminView,
    icon: History,
  },
  {
    name: "Data Customer" as AdminView,
    icon: Users,
  },
];

const pageDescriptions: Record<AdminView, string> = {
  Dashboard:
    "Pantau aktivitas dan performa VoltRide.",
  "Kelola Motor":
    "Kelola seluruh kendaraan listrik VoltRide.",
  "Data Penyewaan":
    "Pantau transaksi penyewaan kendaraan.",
  "Data Customer":
    "Kelola informasi customer yang terdaftar.",
  Profil:
    "Kelola informasi akun administrator.",
};

// =============================================
// HELPERS
// =============================================

function getInitial(name: string) {
  return name.trim().charAt(0).toUpperCase() || "A";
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
  }).format(date);
}

function formatDateTime(value?: string | null) {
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

function getStatusLabel(status: string) {
  const labels: Record<string, string> = {
    available: "Tersedia",
    rented: "Disewa",
    maintenance: "Maintenance",
    unavailable: "Tidak Tersedia",
    active: "Berlangsung",
    completed: "Selesai",
    pending: "Menunggu",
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
    status === "rented" ||
    status === "active"
  ) {
    return "info";
  }

  if (
    status === "maintenance" ||
    status === "pending"
  ) {
    return "warning";
  }

  return "danger";
}

// =============================================
// ADMIN DASHBOARD
// =============================================

export default function AdminDashboard() {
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
    useState<AdminView>("Dashboard");

  const [theme, setTheme] =
    useState<Theme>("dark");

  const [sidebarOpen, setSidebarOpen] =
    useState(true);

  const [mobileSidebarOpen, setMobileSidebarOpen] =
    useState(false);

  const [profileOpen, setProfileOpen] =
    useState(false);

  const profileRef =
    useRef<HTMLDivElement>(null);

  // ===========================================
  // DATABASE STATE
  // ===========================================

  const [motors, setMotors] =
    useState<Motor[]>([]);

  const [customers, setCustomers] =
    useState<Customer[]>([]);

  const [rentals, setRentals] =
    useState<Rental[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [refreshing, setRefreshing] =
    useState(false);

  const [saving, setSaving] =
    useState(false);

  const [notice, setNotice] =
    useState<Notice | null>(null);

  const [dataError, setDataError] =
    useState("");

  // ===========================================
  // SEARCH AND FILTER
  // ===========================================

  const [motorSearch, setMotorSearch] =
    useState("");

  const [motorFilter, setMotorFilter] =
    useState("all");

  const [customerSearch, setCustomerSearch] =
    useState("");

  const [rentalSearch, setRentalSearch] =
    useState("");

  const [rentalFilter, setRentalFilter] =
    useState("all");

  // ===========================================
  // MOTOR MODAL
  // ===========================================

  const [motorModalOpen, setMotorModalOpen] =
    useState(false);

  const [editingMotor, setEditingMotor] =
    useState<Motor | null>(null);

  const [motorForm, setMotorForm] =
    useState<MotorForm>({
      ...defaultMotorForm,
    });

  const [deleteMotor, setDeleteMotor] =
    useState<Motor | null>(null);

  const [logoutOpen, setLogoutOpen] =
    useState(false);

  // ===========================================
  // PROFILE STATE
  // ===========================================

  const [fullName, setFullName] =
    useState(profile?.full_name || "");

  const [phone, setPhone] =
    useState(profile?.phone || "");

  const adminName =
    profile?.full_name || "Administrator";

  const adminEmail =
    user?.email || profile?.email || "";

  // ===========================================
  // THEME
  // ===========================================

  useEffect(() => {
    const savedTheme =
      localStorage.getItem("voltride-admin-theme");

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
      "voltride-admin-theme",
      nextTheme
    );
  }

  // ===========================================
  // PROFILE SYNC
  // ===========================================

  useEffect(() => {
    setFullName(profile?.full_name || "");
    setPhone(profile?.phone || "");
  }, [profile]);

  // ===========================================
  // CLOSE PROFILE DROPDOWN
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
  // NOTICE AUTO CLOSE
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
      if (!isAdmin) return;

      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setDataError("");

      try {
        const [
          motorResult,
          customerResult,
          rentalResult,
        ] = await Promise.all([
          supabase
            .from("motors")
            .select("*")
            .order("code", {
              ascending: true,
            }),

          supabase
            .from("profiles")
            .select("*")
            .eq("role", "customer")
            .order("created_at", {
              ascending: false,
            }),

          supabase
            .from("rentals")
            .select("*")
            .order("start_time", {
              ascending: false,
            }),
        ]);

        if (motorResult.error) {
          throw motorResult.error;
        }

        if (customerResult.error) {
          throw customerResult.error;
        }

        if (rentalResult.error) {
          throw rentalResult.error;
        }

        setMotors(
          (motorResult.data || []) as Motor[]
        );

        setCustomers(
          (customerResult.data || []) as Customer[]
        );

        setRentals(
          (rentalResult.data || []) as Rental[]
        );

      } catch (error) {
        const message =
          getErrorMessage(error);

        console.error(
          "Admin load data:",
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
    [isAdmin]
  );

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // ===========================================
  // NAVIGATION
  // ===========================================

  function navigate(nextView: AdminView) {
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

  const totalMotors = motors.length;

  const availableMotors = motors.filter(
    (motor) => motor.status === "available"
  ).length;

  const rentedMotors = motors.filter(
    (motor) => motor.status === "rented"
  ).length;

  const maintenanceMotors = motors.filter(
    (motor) => motor.status === "maintenance"
  ).length;

  const totalCustomers = customers.length;

  const totalRentals = rentals.length;

  const activeRentals = rentals.filter(
    (rental) => rental.status === "active"
  ).length;

  const completedRentals = rentals.filter(
    (rental) => rental.status === "completed"
  ).length;

  const completedRentalValue = rentals
    .filter(
      (rental) =>
        rental.status === "completed"
    )
    .reduce(
      (total, rental) =>
        total + Number(rental.total_price || 0),
      0
    );

  const availablePercentage =
    totalMotors > 0
      ? Math.round(
          (availableMotors / totalMotors) * 100
        )
      : 0;

  // ===========================================
  // FILTERED DATA
  // ===========================================

  const filteredMotors = motors.filter(
    (motor) => {
      const keyword =
        motorSearch.toLowerCase();

      const matchesSearch =
        motor.name.toLowerCase().includes(keyword) ||
        motor.code.toLowerCase().includes(keyword) ||
        (motor.location || "")
          .toLowerCase()
          .includes(keyword);

      const matchesStatus =
        motorFilter === "all" ||
        motor.status === motorFilter;

      return matchesSearch && matchesStatus;
    }
  );

  const filteredCustomers = customers.filter(
    (customer) => {
      const keyword =
        customerSearch.toLowerCase();

      return (
        (customer.full_name || "")
          .toLowerCase()
          .includes(keyword) ||
        (customer.email || "")
          .toLowerCase()
          .includes(keyword) ||
        (customer.phone || "")
          .toLowerCase()
          .includes(keyword)
      );
    }
  );

  function getCustomerName(id: string) {
    return (
      customers.find(
        (customer) => customer.id === id
      )?.full_name || "Pengguna"
    );
  }

  function getMotorName(id: string) {
    return (
      motors.find(
        (motor) => motor.id === id
      )?.name || "Motor tidak tersedia"
    );
  }

  const filteredRentals = rentals.filter(
    (rental) => {
      const keyword =
        rentalSearch.toLowerCase();

      const matchesSearch =
        rental.id.toLowerCase().includes(keyword) ||
        getCustomerName(rental.user_id)
          .toLowerCase()
          .includes(keyword) ||
        getMotorName(rental.motor_id)
          .toLowerCase()
          .includes(keyword);

      const matchesStatus =
        rentalFilter === "all" ||
        rental.status === rentalFilter;

      return matchesSearch && matchesStatus;
    }
  );

  // ===========================================
  // OPEN ADD MOTOR MODAL
  // ===========================================

  function openAddMotor() {
    setEditingMotor(null);

    setMotorForm({
      ...defaultMotorForm,
    });

    setMotorModalOpen(true);
  }

  // ===========================================
  // OPEN EDIT MOTOR MODAL
  // ===========================================

  function openEditMotor(motor: Motor) {
    setEditingMotor(motor);

    setMotorForm({
      code: motor.code,
      name: motor.name,
      description: motor.description || "",
      image_url: motor.image_url || "",
      battery: motor.battery,
      range_km: motor.range_km,
      max_speed: motor.max_speed,
      location: motor.location || "",
      price: motor.price,
      color: motor.color || "#22c55e",
      status: motor.status,
    });

    setMotorModalOpen(true);
  }

  function closeMotorModal() {
    if (saving) return;

    setMotorModalOpen(false);
    setEditingMotor(null);
  }

  function updateMotorForm<
    K extends keyof MotorForm
  >(
    key: K,
    value: MotorForm[K]
  ) {
    setMotorForm((previous) => ({
      ...previous,
      [key]: value,
    }));
  }

  // ===========================================
  // SAVE MOTOR
  // ===========================================

  async function handleSaveMotor(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!isAdmin || saving) return;

    if (
      !motorForm.code.trim() ||
      !motorForm.name.trim() ||
      !motorForm.location.trim()
    ) {
      setNotice({
        type: "error",
        message:
          "Kode, nama, dan lokasi motor wajib diisi.",
      });

      return;
    }

    if (
      !Number.isFinite(motorForm.battery) ||
      motorForm.battery < 0 ||
      motorForm.battery > 100
    ) {
      setNotice({
        type: "error",
        message:
          "Baterai harus berada di antara 0–100%.",
      });

      return;
    }

    if (
      !Number.isFinite(motorForm.price) ||
      motorForm.price <= 0 ||
      !Number.isFinite(motorForm.range_km) ||
      motorForm.range_km <= 0 ||
      !Number.isFinite(motorForm.max_speed) ||
      motorForm.max_speed <= 0
    ) {
      setNotice({
        type: "error",
        message:
          "Harga, jarak tempuh, dan kecepatan harus lebih dari 0.",
      });

      return;
    }

    const duplicateCode = motors.some(
      (motor) =>
        motor.code.toUpperCase() ===
          motorForm.code.trim().toUpperCase() &&
        motor.id !== editingMotor?.id
    );

    if (duplicateCode) {
      setNotice({
        type: "error",
        message:
          "Kode motor sudah digunakan.",
      });

      return;
    }

    setSaving(true);

    try {
      const payload = {
        code: motorForm.code
          .trim()
          .toUpperCase(),

        name: motorForm.name.trim(),

        description:
          motorForm.description.trim() || null,

        image_url:
          motorForm.image_url.trim() || null,

        battery: Number(motorForm.battery),

        range_km: Number(motorForm.range_km),

        max_speed: Number(motorForm.max_speed),

        location: motorForm.location.trim(),

        price: Number(motorForm.price),

        color: motorForm.color,

        status: motorForm.status,
      };

      if (editingMotor) {
        const { error } = await supabase
          .from("motors")
          .update(payload)
          .eq("id", editingMotor.id)
          .select("id")
          .single();

        if (error) throw error;

      } else {
        const { error } = await supabase
          .from("motors")
          .insert(payload)
          .select("id")
          .single();

        if (error) throw error;
      }

      setNotice({
        type: "success",
        message: editingMotor
          ? "Data motor berhasil diperbarui."
          : "Motor baru berhasil ditambahkan.",
      });

      setMotorModalOpen(false);
      setEditingMotor(null);

      await loadData(true);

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
  // DELETE MOTOR
  // ===========================================

  async function handleDeleteMotor() {
    if (
      !deleteMotor ||
      !isAdmin ||
      saving
    ) {
      return;
    }

    const hasRental = rentals.some(
      (rental) =>
        rental.motor_id === deleteMotor.id
    );

    if (
      deleteMotor.status === "rented" ||
      hasRental
    ) {
      setNotice({
        type: "error",
        message:
          "Motor memiliki riwayat penyewaan. Gunakan status maintenance agar riwayat tetap tersimpan.",
      });

      setDeleteMotor(null);

      return;
    }

    setSaving(true);

    try {
      const { error } = await supabase
        .from("motors")
        .delete()
        .eq("id", deleteMotor.id)
        .select("id")
        .single();

      if (error) throw error;

      setNotice({
        type: "success",
        message:
          "Motor berhasil dihapus.",
      });

      setDeleteMotor(null);

      await loadData(true);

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
  // SAVE ADMIN PROFILE
  // ===========================================

  async function handleSaveProfile(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (
      !user ||
      !isAdmin ||
      saving
    ) {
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
          "vad-status " +
          getStatusClass(status)
        }
      >
        <span className="vad-status-dot" />

        {getStatusLabel(status)}
      </span>
    );
  }

  // ===========================================
  // EMPTY STATE
  // ===========================================

  function renderEmpty(
    title: string,
    description: string
  ) {
    return (
      <div className="vad-empty">

        <div className="vad-empty-icon">
          <Search size={32} />
        </div>

        <h3>{title}</h3>

        <p>{description}</p>

      </div>
    );
  }

  // ===========================================
  // MOTOR CARD
  // ===========================================

  function renderMotorCard(motor: Motor) {
    const motorColor =
      motor.color || "#22c55e";

    return (
      <article
        key={motor.id}
        className="vad-motor-card"
      >

        <div
          className="vad-motor-image"
          style={{
            color: motorColor,
            backgroundColor:
              /^#[0-9a-fA-F]{6}$/.test(motorColor)
                ? `${motorColor}15`
                : undefined,
          }}
        >

          <div className="vad-motor-circle" />

          <div className="vad-motor-status">
            {renderStatus(motor.status)}
          </div>

          {motor.image_url ? (
            <img
              src={motor.image_url}
              alt={motor.name}
              className="vad-motor-photo"
              loading="lazy"
            />
          ) : (
            <Bike
              size={90}
              strokeWidth={1.4}
              className="vad-motor-symbol"
            />
          )}

          <span className="vad-motor-code">
            {motor.code}
          </span>

        </div>

        <div className="vad-motor-content">

          <h3>{motor.name}</h3>

          <div className="vad-motor-location">

            <MapPin size={15} />

            <span>{motor.location}</span>

          </div>

          <div className="vad-motor-specs">

            <div>

              <BatteryCharging size={19} />

              <strong>
                {motor.battery}%
              </strong>

              <small>Baterai</small>

            </div>

            <div>

              <Zap size={19} />

              <strong>
                {motor.range_km} km
              </strong>

              <small>Jarak</small>

            </div>

            <div>

              <Gauge size={19} />

              <strong>
                {motor.max_speed} km/h
              </strong>

              <small>Kecepatan</small>

            </div>

          </div>

          <div className="vad-battery">

            <div className="vad-battery-label">

              <span>Kapasitas baterai</span>

              <strong>
                {motor.battery}%
              </strong>

            </div>

            <div className="vad-battery-track">

              <span
                style={{
                  width:
                    `${Math.max(
                      0,
                      Math.min(100, motor.battery)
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

          <div className="vad-motor-price">

            <div>

              <small>Harga sewa</small>

              <strong>
                {formatRupiah(motor.price)}
              </strong>

              <span>/ 30 menit</span>

            </div>

          </div>

          <div className="vad-motor-actions">

            <button
              type="button"
              className="vad-secondary"
              onClick={() => openEditMotor(motor)}
            >

              <Pencil size={16} />

              Edit Motor

            </button>

            <button
              type="button"
              className="vad-delete-button"
              title="Hapus motor"
              aria-label="Hapus motor"
              onClick={() => setDeleteMotor(motor)}
            >

              <Trash2 size={17} />

            </button>

          </div>

        </div>

      </article>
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
        "Belum ada penyewaan",
        "Data penyewaan customer akan muncul di sini."
      );
    }

    return (
      <div className="vad-table-wrapper">

        <table className="vad-table">

          <thead>

            <tr>
              <th>Customer</th>
              <th>Motor</th>
              <th>Durasi</th>
              <th>Waktu Mulai</th>
              <th>Total Harga</th>
              <th>Status</th>
            </tr>

          </thead>

          <tbody>

            {items.map((rental) => (
              <tr key={rental.id}>

                <td>

                  <div className="vad-table-user">

                    <div className="vad-table-avatar">

                      {getInitial(
                        getCustomerName(
                          rental.user_id
                        )
                      )}

                    </div>

                    <div>

                      <strong>
                        {getCustomerName(
                          rental.user_id
                        )}
                      </strong>

                      <small>
                        #{rental.id.slice(0, 8)}
                      </small>

                    </div>

                  </div>

                </td>

                <td>

                  <div className="vad-table-motor">

                    <Bike size={19} />

                    <span>
                      {getMotorName(
                        rental.motor_id
                      )}
                    </span>

                  </div>

                </td>

                <td>
                  {rental.duration_minutes} menit
                </td>

                <td>
                  {formatDateTime(
                    rental.start_time
                  )}
                </td>

                <td>

                  <strong className="vad-price-text">

                    {formatRupiah(
                      rental.total_price
                    )}

                  </strong>

                </td>

                <td>
                  {renderStatus(rental.status)}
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
        title: "Total Motor",
        value: totalMotors,
        description:
          `${availableMotors} motor tersedia`,
        icon: Bike,
        color: "green",
      },
      {
        title: "Total Customer",
        value: totalCustomers,
        description:
          "Customer terdaftar",
        icon: Users,
        color: "blue",
      },
      {
        title: "Total Penyewaan",
        value: totalRentals,
        description:
          `${activeRentals} sedang berlangsung`,
        icon: History,
        color: "purple",
      },
      {
        title: "Nilai Sewa Selesai",
        value: formatRupiah(
          completedRentalValue
        ),
        description:
          "Total nilai penyewaan selesai",
        icon: Wallet,
        color: "orange",
      },
    ];

    return (
      <>

        <section className="vad-welcome">

          <div>

            <span className="vad-section-label">
              ADMIN OVERVIEW
            </span>

            <h2>
              Selamat datang, {adminName}!
            </h2>

            <p>
              Kelola dan pantau seluruh aktivitas
              VoltRide dalam satu dashboard.
            </p>

          </div>

          <div className="vad-date-badge">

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

        {/* ADMIN HERO */}

        <section className="vad-hero">

          <div className="vad-hero-content">

            <div className="vad-hero-tag">

              <ShieldCheck size={15} />

              ADMIN CONTROL CENTER

            </div>

            <h2>

              Manage smarter.

              <br />

              <span>
                Ride greener.
              </span>

            </h2>

            <p>
              Kelola kendaraan listrik,
              pantau penyewaan, dan tingkatkan
              pengalaman customer bersama VoltRide.
            </p>

            <div className="vad-hero-actions">

              <button
                type="button"
                className="vad-primary"
                onClick={openAddMotor}
              >

                <Plus size={19} />

                Tambah Motor

              </button>

              <button
                type="button"
                className="vad-secondary"
                onClick={() =>
                  navigate("Data Penyewaan")
                }
              >

                Lihat Penyewaan

                <ArrowRight size={17} />

              </button>

            </div>

          </div>

          <div className="vad-hero-art">

            <div className="vad-hero-ring ring-one" />

            <div className="vad-hero-ring ring-two" />

            <div className="vad-hero-ring ring-three" />

            <div className="vad-hero-bike">

              <Bike
                size={160}
                strokeWidth={1.4}
              />

            </div>

            <div className="vad-floating-icon floating-one">

              <Zap size={25} />

            </div>

            <div className="vad-floating-icon floating-two">

              <Activity size={23} />

            </div>

          </div>

        </section>

        {/* STATISTICS */}

        <section className="vad-stats">

          {stats.map((stat) => {
            const Icon = stat.icon;

            return (
              <article
                key={stat.title}
                className="vad-stat-card"
              >

                <div className="vad-stat-top">

                  <div
                    className={
                      "vad-stat-icon " +
                      stat.color
                    }
                  >

                    <Icon size={23} />

                  </div>

                  <ArrowUpRight
                    size={18}
                    className="vad-stat-arrow"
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

        {/* OVERVIEW GRID */}

        <section className="vad-overview-grid">

          <article className="vad-panel">

            <div className="vad-panel-heading">

              <div>

                <span className="vad-section-label">
                  FLEET STATUS
                </span>

                <h3>Status Kendaraan</h3>

                <p>
                  Kondisi seluruh motor listrik.
                </p>

              </div>

              <div className="vad-panel-icon">

                <Bike size={22} />

              </div>

            </div>

            <div className="vad-fleet-chart">

              <div
                className="vad-fleet-ring"
                style={{
                  background:
                    `conic-gradient(
                      #22c55e ${availablePercentage}%,
                      var(--vad-border, #26352d) 0
                    )`,
                }}
              >

                <div className="vad-fleet-ring-inner">

                  <strong>
                    {availablePercentage}%
                  </strong>

                  <small>Tersedia</small>

                </div>

              </div>

              <div className="vad-fleet-legend">

                <div>

                  <span className="vad-legend-dot green" />

                  <p>Tersedia</p>

                  <strong>
                    {availableMotors}
                  </strong>

                </div>

                <div>

                  <span className="vad-legend-dot blue" />

                  <p>Disewa</p>

                  <strong>
                    {rentedMotors}
                  </strong>

                </div>

                <div>

                  <span className="vad-legend-dot orange" />

                  <p>Maintenance</p>

                  <strong>
                    {maintenanceMotors}
                  </strong>

                </div>

                <div>

                  <span className="vad-legend-dot gray" />

                  <p>Lainnya</p>

                  <strong>
                    {Math.max(
                      0,
                      totalMotors -
                        availableMotors -
                        rentedMotors -
                        maintenanceMotors
                    )}
                  </strong>

                </div>

              </div>

            </div>

          </article>

          <article className="vad-panel">

            <div className="vad-panel-heading">

              <div>

                <span className="vad-section-label">
                  RENTAL ACTIVITY
                </span>

                <h3>Aktivitas Penyewaan</h3>

                <p>
                  Ringkasan transaksi VoltRide.
                </p>

              </div>

              <div className="vad-panel-icon">

                <TrendingUp size={22} />

              </div>

            </div>

            <div className="vad-activity-list">

              <div className="vad-activity-item">

                <div className="vad-activity-icon blue">

                  <Clock size={21} />

                </div>

                <div>

                  <strong>
                    Sedang Berlangsung
                  </strong>

                  <small>
                    Penyewaan aktif
                  </small>

                </div>

                <b>{activeRentals}</b>

              </div>

              <div className="vad-activity-item">

                <div className="vad-activity-icon green">

                  <CheckCircle2 size={21} />

                </div>

                <div>

                  <strong>
                    Penyewaan Selesai
                  </strong>

                  <small>
                    Transaksi selesai
                  </small>

                </div>

                <b>{completedRentals}</b>

              </div>

              <div className="vad-activity-item">

                <div className="vad-activity-icon purple">

                  <History size={21} />

                </div>

                <div>

                  <strong>
                    Total Penyewaan
                  </strong>

                  <small>
                    Seluruh transaksi
                  </small>

                </div>

                <b>{totalRentals}</b>

              </div>

            </div>

          </article>

        </section>

        {/* RECENT RENTALS */}

        <section className="vad-panel">

          <div className="vad-panel-heading">

            <div>

              <span className="vad-section-label">
                RECENT ACTIVITY
              </span>

              <h3>Penyewaan Terbaru</h3>

              <p>
                Aktivitas penyewaan customer terkini.
              </p>

            </div>

            <button
              type="button"
              className="vad-text-button"
              onClick={() =>
                navigate("Data Penyewaan")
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
  // MANAGE MOTORS VIEW
  // ===========================================

  function renderMotors() {
    return (
      <>

        <section className="vad-section-heading">

          <div>

            <span className="vad-section-label">
              FLEET MANAGEMENT
            </span>

            <h2>Kelola Motor Listrik</h2>

            <p>
              Tambah dan kelola kendaraan listrik
              yang tersedia untuk customer.
            </p>

          </div>

          <button
            type="button"
            className="vad-primary"
            onClick={openAddMotor}
          >

            <Plus size={19} />

            Tambah Motor

          </button>

        </section>

        <section className="vad-mini-stats">

          <div className="vad-mini-stat">

            <Bike size={24} />

            <div>

              <small>Total Motor</small>

              <strong>{totalMotors}</strong>

            </div>

          </div>

          <div className="vad-mini-stat">

            <CheckCircle2 size={24} />

            <div>

              <small>Tersedia</small>

              <strong>{availableMotors}</strong>

            </div>

          </div>

          <div className="vad-mini-stat">

            <Clock size={24} />

            <div>

              <small>Disewa</small>

              <strong>{rentedMotors}</strong>

            </div>

          </div>

          <div className="vad-mini-stat">

            <Settings size={24} />

            <div>

              <small>Maintenance</small>

              <strong>
                {maintenanceMotors}
              </strong>

            </div>

          </div>

        </section>

        <div className="vad-toolbar">

          <div className="vad-search">

            <Search size={19} />

            <input
              type="text"
              placeholder="Cari nama, kode, atau lokasi motor..."
              value={motorSearch}
              onChange={(event) =>
                setMotorSearch(
                  event.target.value
                )
              }
            />

            {motorSearch && (
              <button
                type="button"
                onClick={() =>
                  setMotorSearch("")
                }
                aria-label="Hapus pencarian"
              >

                <X size={16} />

              </button>
            )}

          </div>

          <div className="vad-filter">

            <select
              value={motorFilter}
              onChange={(event) =>
                setMotorFilter(
                  event.target.value
                )
              }
            >

              <option value="all">
                Semua Status
              </option>

              <option value="available">
                Tersedia
              </option>

              <option value="rented">
                Disewa
              </option>

              <option value="maintenance">
                Maintenance
              </option>

              <option value="unavailable">
                Tidak Tersedia
              </option>

            </select>

          </div>

          <button
            type="button"
            className="vad-icon-button"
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
                  ? "vad-spin"
                  : ""
              }
            />

          </button>

        </div>

        <p className="vad-result-info">

          Menampilkan {filteredMotors.length}
          {" "}dari {totalMotors} kendaraan.

        </p>

        {filteredMotors.length > 0 ? (
          <section className="vad-motor-grid">

            {filteredMotors.map(
              renderMotorCard
            )}

          </section>
        ) : (
          renderEmpty(
            "Motor tidak ditemukan",
            "Tambahkan motor baru atau ubah pencarian."
          )
        )}

      </>
    );
  }

  // ===========================================
  // RENTALS VIEW
  // ===========================================

  function renderRentals() {
    return (
      <>

        <section className="vad-section-heading">

          <div>

            <span className="vad-section-label">
              RENTAL MANAGEMENT
            </span>

            <h2>Data Penyewaan</h2>

            <p>
              Pantau seluruh transaksi
              penyewaan motor listrik.
            </p>

          </div>

          <button
            type="button"
            className="vad-secondary"
            disabled={refreshing}
            onClick={() => {
              void loadData(true);
            }}
          >

            <RefreshCw
              size={17}
              className={
                refreshing
                  ? "vad-spin"
                  : ""
              }
            />

            Refresh Data

          </button>

        </section>

        <section className="vad-mini-stats">

          <div className="vad-mini-stat">

            <History size={24} />

            <div>

              <small>Total Penyewaan</small>

              <strong>{totalRentals}</strong>

            </div>

          </div>

          <div className="vad-mini-stat">

            <Clock size={24} />

            <div>

              <small>Berlangsung</small>

              <strong>{activeRentals}</strong>

            </div>

          </div>

          <div className="vad-mini-stat">

            <CheckCircle2 size={24} />

            <div>

              <small>Selesai</small>

              <strong>{completedRentals}</strong>

            </div>

          </div>

          <div className="vad-mini-stat">

            <Wallet size={24} />

            <div>

              <small>Nilai Sewa Selesai</small>

              <strong>

                {formatRupiah(
                  completedRentalValue
                )}

              </strong>

            </div>

          </div>

        </section>

        <div className="vad-toolbar">

          <div className="vad-search">

            <Search size={19} />

            <input
              type="text"
              placeholder="Cari customer atau motor..."
              value={rentalSearch}
              onChange={(event) =>
                setRentalSearch(
                  event.target.value
                )
              }
            />

          </div>

          <div className="vad-filter">

            <select
              value={rentalFilter}
              onChange={(event) =>
                setRentalFilter(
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

              <option value="completed">
                Selesai
              </option>

              <option value="pending">
                Menunggu
              </option>

              <option value="cancelled">
                Dibatalkan
              </option>

            </select>

          </div>

        </div>

        <section className="vad-panel">

          <div className="vad-panel-heading">

            <div>

              <h3>Riwayat Penyewaan</h3>

              <p>
                {filteredRentals.length}
                {" "}transaksi ditemukan.
              </p>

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
  // CUSTOMERS VIEW
  // ===========================================

  function renderCustomers() {
    return (
      <>

        <section className="vad-section-heading">

          <div>

            <span className="vad-section-label">
              CUSTOMER MANAGEMENT
            </span>

            <h2>Data Customer</h2>

            <p>
              Informasi seluruh customer
              yang terdaftar di VoltRide.
            </p>

          </div>

          <div className="vad-count-badge">

            <Users size={19} />

            {totalCustomers} Customer

          </div>

        </section>

        <div className="vad-toolbar">

          <div className="vad-search">

            <Search size={19} />

            <input
              type="text"
              placeholder="Cari nama, email, atau nomor telepon..."
              value={customerSearch}
              onChange={(event) =>
                setCustomerSearch(
                  event.target.value
                )
              }
            />

          </div>

          <button
            type="button"
            className="vad-secondary"
            disabled={refreshing}
            onClick={() => {
              void loadData(true);
            }}
          >

            <RefreshCw
              size={17}
              className={
                refreshing
                  ? "vad-spin"
                  : ""
              }
            />

            Refresh

          </button>

        </div>

        <section className="vad-panel">

          <div className="vad-panel-heading">

            <div>

              <h3>Daftar Customer</h3>

              <p>
                {filteredCustomers.length}
                {" "}customer ditemukan.
              </p>

            </div>

          </div>

          {filteredCustomers.length > 0 ? (

            <div className="vad-table-wrapper">

              <table className="vad-table">

                <thead>

                  <tr>
                    <th>No.</th>
                    <th>Nama Customer</th>
                    <th>Email</th>
                    <th>No. Telepon</th>
                    <th>Role</th>
                    <th>Total Sewa</th>
                    <th>Tanggal Daftar</th>
                  </tr>

                </thead>

                <tbody>

                  {filteredCustomers.map(
                    (customer, index) => (
                      <tr key={customer.id}>

                        <td>{index + 1}</td>

                        <td>

                          <div className="vad-table-user">

                            <div className="vad-table-avatar">

                              {getInitial(
                                customer.full_name || "C"
                              )}

                            </div>

                            <div>

                              <strong>

                                {customer.full_name ||
                                  "Customer"}

                              </strong>

                              <small>
                                VoltRide Member
                              </small>

                            </div>

                          </div>

                        </td>

                        <td>{customer.email}</td>

                        <td>
                          {customer.phone || "-"}
                        </td>

                        <td>

                          <span className="vad-role-badge">

                            <User size={13} />

                            Customer

                          </span>

                        </td>

                        <td>

                          {rentals.filter(
                            (rental) =>
                              rental.user_id ===
                              customer.id
                          ).length}

                        </td>

                        <td>

                          {formatDate(
                            customer.created_at
                          )}

                        </td>

                      </tr>
                    )
                  )}

                </tbody>

              </table>

            </div>

          ) : (

            renderEmpty(
              "Customer tidak ditemukan",
              "Belum ada customer yang sesuai dengan pencarian."
            )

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

        <section className="vad-section-heading">

          <div>

            <span className="vad-section-label">
              ACCOUNT SETTINGS
            </span>

            <h2>Profil Administrator</h2>

            <p>
              Kelola informasi akun
              dan preferensi tampilan.
            </p>

          </div>

        </section>

        <section className="vad-profile-layout">

          <article className="vad-panel vad-profile-card">

            <div className="vad-profile-cover">

              <Zap size={85} />

            </div>

            <div className="vad-profile-card-content">

              <div className="vad-avatar vad-avatar-xl">

                {getInitial(adminName)}

              </div>

              <h2>{adminName}</h2>

              <p>{adminEmail}</p>

              <span className="vad-admin-badge">

                <ShieldCheck size={15} />

                Administrator

              </span>

              <div className="vad-profile-info">

                <div>

                  <Mail size={18} />

                  <span>{adminEmail}</span>

                </div>

                <div>

                  <Phone size={18} />

                  <span>

                    {profile?.phone ||
                      "Belum diatur"}

                  </span>

                </div>

                <div>

                  <ShieldCheck size={18} />

                  <span>
                    Admin Access
                  </span>

                </div>

              </div>

            </div>

          </article>

          <div className="vad-profile-details">

            <article className="vad-panel">

              <div className="vad-panel-heading">

                <div>

                  <h3>Informasi Pribadi</h3>

                  <p>
                    Perbarui informasi akun admin.
                  </p>

                </div>

                <User size={23} />

              </div>

              <form onSubmit={handleSaveProfile}>

                <div className="vad-form-group">

                  <label>Nama Lengkap</label>

                  <div className="vad-input-wrapper">

                    <User size={18} />

                    <input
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

                <div className="vad-form-group">

                  <label>Email</label>

                  <div className="vad-input-wrapper">

                    <Mail size={18} />

                    <input
                      type="email"
                      value={adminEmail}
                      disabled
                    />

                  </div>

                  <small>
                    Email akun tidak dapat diubah
                    melalui halaman ini.
                  </small>

                </div>

                <div className="vad-form-group">

                  <label>Nomor Telepon</label>

                  <div className="vad-input-wrapper">

                    <Phone size={18} />

                    <input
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

                <div className="vad-form-actions">

                  <button
                    type="button"
                    className="vad-secondary"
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
                    className="vad-primary"
                    disabled={saving}
                  >

                    {saving ? (

                      <Loader2
                        size={17}
                        className="vad-spin"
                      />

                    ) : (

                      <Save size={17} />

                    )}

                    Simpan Perubahan

                  </button>

                </div>

              </form>

            </article>

            <article className="vad-panel">

              <div className="vad-panel-heading">

                <div>

                  <h3>Preferensi Tampilan</h3>

                  <p>
                    Sesuaikan tampilan dashboard.
                  </p>

                </div>

                <Settings size={22} />

              </div>

              <div className="vad-preference-row">

                <div className="vad-preference-icon">

                  {theme === "dark" ? (
                    <Moon size={22} />
                  ) : (
                    <Sun size={22} />
                  )}

                </div>

                <div className="vad-preference-info">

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
                    "vad-switch " +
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

            <article className="vad-panel vad-danger-panel">

              <div>

                <h3>Keluar dari Akun</h3>

                <p>
                  Akhiri sesi administrator
                  pada perangkat ini.
                </p>

              </div>

              <button
                type="button"
                className="vad-danger-button"
                onClick={() =>
                  setLogoutOpen(true)
                }
              >

                <LogOut size={17} />

                Logout

              </button>

            </article>

          </div>

        </section>

      </>
    );
  }

  // ===========================================
  // MOTOR FORM MODAL
  // ===========================================

  function renderMotorModal() {
    if (!motorModalOpen) return null;

    return (
      <div
        className="vad-modal-overlay"
        onClick={closeMotorModal}
      >

        <section
          className="vad-modal vad-motor-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="motor-modal-title"
          onClick={(event) =>
            event.stopPropagation()
          }
        >

          <div className="vad-modal-heading">

            <div>

              <span className="vad-section-label">
                FLEET MANAGEMENT
              </span>

              <h2 id="motor-modal-title">

                {editingMotor
                  ? "Edit Motor Listrik"
                  : "Tambah Motor Listrik"}

              </h2>

              <p>

                {editingMotor
                  ? "Perbarui informasi kendaraan."
                  : "Masukkan informasi kendaraan baru."}

              </p>

            </div>

            <button
              type="button"
              className="vad-icon-button"
              onClick={closeMotorModal}
              disabled={saving}
              aria-label="Tutup modal"
            >

              <X size={22} />

            </button>

          </div>

          <form onSubmit={handleSaveMotor}>

            <div className="vad-form-preview">

              <div
                className="vad-form-preview-icon"
                style={{
                  color: motorForm.color,
                }}
              >

                <Bike size={65} />

              </div>

              <div>

                <small>PREVIEW KENDARAAN</small>

                <h3>

                  {motorForm.name ||
                    "Nama Motor"}

                </h3>

                <p>

                  {motorForm.code ||
                    "EV-XXX"}

                </p>

              </div>

            </div>

            <div className="vad-form-grid">

              {/* KODE MOTOR */}

              <div className="vad-form-group">

                <label>Kode Motor *</label>

                <input
                  type="text"
                  placeholder="EV-007"
                  value={motorForm.code}
                  required
                  maxLength={30}
                  onChange={(event) =>
                    updateMotorForm(
                      "code",
                      event.target.value
                    )
                  }
                />

              </div>

              {/* NAMA MOTOR */}

              <div className="vad-form-group">

                <label>Nama Motor *</label>

                <input
                  type="text"
                  placeholder="Gesits Electric"
                  value={motorForm.name}
                  required
                  onChange={(event) =>
                    updateMotorForm(
                      "name",
                      event.target.value
                    )
                  }
                />

              </div>

              {/* BATERAI */}

              <div className="vad-form-group">

                <label>Kapasitas Baterai (%) *</label>

                <input
                  type="number"
                  min={0}
                  max={100}
                  value={motorForm.battery}
                  required
                  onChange={(event) =>
                    updateMotorForm(
                      "battery",
                      Number(event.target.value)
                    )
                  }
                />

              </div>

              {/* JARAK TEMPUH */}

              <div className="vad-form-group">

                <label>Jarak Tempuh (km) *</label>

                <input
                  type="number"
                  min={1}
                  value={motorForm.range_km}
                  required
                  onChange={(event) =>
                    updateMotorForm(
                      "range_km",
                      Number(event.target.value)
                    )
                  }
                />

              </div>

              {/* KECEPATAN */}

              <div className="vad-form-group">

                <label>Kecepatan Maksimal (km/h) *</label>

                <input
                  type="number"
                  min={1}
                  value={motorForm.max_speed}
                  required
                  onChange={(event) =>
                    updateMotorForm(
                      "max_speed",
                      Number(event.target.value)
                    )
                  }
                />

              </div>

              {/* HARGA */}

              <div className="vad-form-group">

                <label>Harga / 30 Menit (Rp) *</label>

                <input
                  type="number"
                  min={1}
                  step={1}
                  value={motorForm.price}
                  required
                  onChange={(event) =>
                    updateMotorForm(
                      "price",
                      Number(event.target.value)
                    )
                  }
                />

              </div>

              {/* LOKASI */}

              <div className="vad-form-group vad-form-wide">

                <label>Lokasi Motor *</label>

                <div className="vad-input-wrapper">

                  <MapPin size={18} />

                  <input
                    type="text"
                    placeholder="Jakarta Selatan"
                    value={motorForm.location}
                    required
                    onChange={(event) =>
                      updateMotorForm(
                        "location",
                        event.target.value
                      )
                    }
                  />

                </div>

              </div>

              {/* STATUS */}

              <div className="vad-form-group">

                <label>Status Motor</label>

                <select
                  value={motorForm.status}
                  disabled={
                    editingMotor?.status === "rented"
                  }
                  onChange={(event) =>
                    updateMotorForm(
                      "status",
                      event.target.value
                    )
                  }
                >

                  <option value="available">
                    Tersedia
                  </option>

                  <option
                    value="rented"
                    disabled
                  >
                    Disewa
                  </option>

                  <option value="maintenance">
                    Maintenance
                  </option>

                  <option value="unavailable">
                    Tidak Tersedia
                  </option>

                </select>

              </div>

              {/* WARNA */}

              <div className="vad-form-group">

                <label>Warna Tampilan</label>

                <div className="vad-color-input">

                  <input
                    type="color"
                    value={
                      /^#[0-9a-fA-F]{6}$/.test(
                        motorForm.color
                      )
                        ? motorForm.color
                        : "#22c55e"
                    }
                    onChange={(event) =>
                      updateMotorForm(
                        "color",
                        event.target.value
                      )
                    }
                  />

                  <span>
                    {motorForm.color}
                  </span>

                </div>

              </div>

              {/* IMAGE URL */}

              <div className="vad-form-group vad-form-wide">

                <label>URL Gambar Motor</label>

                <div className="vad-input-wrapper">

                  <ImageIcon size={18} />

                  <input
                    type="url"
                    placeholder="https://example.com/motor.jpg"
                    value={motorForm.image_url}
                    onChange={(event) =>
                      updateMotorForm(
                        "image_url",
                        event.target.value
                      )
                    }
                  />

                </div>

                <small>
                  Opsional. Jika kosong,
                  ikon kendaraan akan ditampilkan.
                </small>

              </div>

              {/* DESKRIPSI */}

              <div className="vad-form-group vad-form-wide">

                <label>Deskripsi Motor</label>

                <textarea
                  rows={4}
                  placeholder="Masukkan deskripsi kendaraan..."
                  value={motorForm.description}
                  onChange={(event) =>
                    updateMotorForm(
                      "description",
                      event.target.value
                    )
                  }
                />

              </div>

            </div>

            <div className="vad-modal-actions">

              <button
                type="button"
                className="vad-secondary"
                onClick={closeMotorModal}
                disabled={saving}
              >

                Batal

              </button>

              <button
                type="submit"
                className="vad-primary"
                disabled={saving}
              >

                {saving ? (

                  <Loader2
                    size={18}
                    className="vad-spin"
                  />

                ) : (

                  <Save size={18} />

                )}

                {saving
                  ? "Menyimpan..."
                  : editingMotor
                  ? "Simpan Perubahan"
                  : "Tambah Motor"}

              </button>

            </div>

          </form>

        </section>

      </div>
    );
  }

  // ===========================================
  // DELETE CONFIRMATION MODAL
  // ===========================================

  function renderDeleteModal() {
    if (!deleteMotor) return null;

    return (
      <div className="vad-modal-overlay">

        <section
          className="vad-modal vad-confirm-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-title"
        >

          <div className="vad-confirm-icon danger">

            <Trash2 size={32} />

          </div>

          <h2 id="delete-title">
            Hapus Motor?
          </h2>

          <p>

            Apakah kamu yakin ingin menghapus
            motor <strong>{deleteMotor.name}</strong>
            {" "}dari database VoltRide?

          </p>

          <div className="vad-warning-box">

            <AlertCircle size={19} />

            <span>

              Data yang sudah dihapus tidak
              dapat dikembalikan.

            </span>

          </div>

          <div className="vad-modal-actions">

            <button
              type="button"
              className="vad-secondary"
              disabled={saving}
              onClick={() =>
                setDeleteMotor(null)
              }
            >

              Batal

            </button>

            <button
              type="button"
              className="vad-danger-button"
              disabled={saving}
              onClick={handleDeleteMotor}
            >

              {saving ? (

                <Loader2
                  size={17}
                  className="vad-spin"
                />

              ) : (

                <Trash2 size={17} />

              )}

              {saving
                ? "Menghapus..."
                : "Ya, Hapus"}

            </button>

          </div>

        </section>

      </div>
    );
  }

  // ===========================================
  // LOGOUT CONFIRMATION MODAL
  // ===========================================

  function renderLogoutModal() {
    if (!logoutOpen) return null;

    return (
      <div className="vad-modal-overlay">

        <section
          className="vad-modal vad-confirm-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="logout-title"
        >

          <div className="vad-confirm-icon danger">

            <LogOut size={32} />

          </div>

          <h2 id="logout-title">
            Keluar dari VoltRide?
          </h2>

          <p>

            Kamu akan keluar dari akun administrator
            dan kembali ke halaman login.

          </p>

          <div className="vad-modal-actions">

            <button
              type="button"
              className="vad-secondary"
              disabled={saving}
              onClick={() =>
                setLogoutOpen(false)
              }
            >

              Batal

            </button>

            <button
              type="button"
              className="vad-danger-button"
              disabled={saving}
              onClick={handleLogout}
            >

              {saving ? (

                <Loader2
                  size={17}
                  className="vad-spin"
                />

              ) : (

                <LogOut size={17} />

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

  if (!isAdmin) {
    return (
      <main className="vad-access-denied">

        <ShieldCheck size={48} />

        <h1>Akses Ditolak</h1>

        <p>
          Halaman ini hanya dapat diakses
          oleh administrator VoltRide.
        </p>

      </main>
    );
  }

  // ===========================================
  // MAIN ADMIN LAYOUT
  // ===========================================

  return (
    <div
      className={
        `vad-app ${theme} ` +
        (sidebarOpen
          ? "sidebar-expanded"
          : "sidebar-collapsed")
      }
    >

      {/* ANIMATED BACKGROUND */}

      <div
        className="vad-background"
        aria-hidden="true"
      >

        <div className="vad-background-orb orb-one" />

        <div className="vad-background-orb orb-two" />

        <div className="vad-background-orb orb-three" />

        <div className="vad-background-grid" />

        <div className="vad-particles">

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
          className="vad-overlay"
          onClick={() =>
            setMobileSidebarOpen(false)
          }
        />

      )}

      {/* SIDEBAR */}

      <aside
        className={
          "vad-sidebar " +
          (sidebarOpen
            ? "expanded "
            : "collapsed ") +
          (mobileSidebarOpen
            ? "open"
            : "")
        }
      >

        <div className="vad-brand">

          <div className="vad-logo">

            <Zap
              size={25}
              fill="currentColor"
            />

          </div>

          <div className="vad-brand-text">

            <strong>
              volt<span>ride.</span>
            </strong>

            <small>
              Admin Control Center
            </small>

          </div>

          <button
            type="button"
            className="vad-mobile-close"
            onClick={() =>
              setMobileSidebarOpen(false)
            }
            aria-label="Tutup sidebar"
          >

            <X size={22} />

          </button>

        </div>

        <div className="vad-sidebar-section">

          <span className="vad-menu-label">
            ADMIN MENU
          </span>

          <nav className="vad-nav">

            {adminMenus.map((menu) => {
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
                      className="vad-nav-chevron"
                    />

                  )}

                </button>
              );
            })}

          </nav>

        </div>

        <div className="vad-sidebar-bottom">

          <div className="vad-eco-card">

            <div className="vad-eco-decoration" />

            <div className="vad-eco-icon">

              <Leaf size={24} />

            </div>

            <span className="vad-section-label">
              SMART MOBILITY
            </span>

            <h3>Manage Green.</h3>

            <p>

              Kelola mobilitas listrik
              untuk masa depan yang lebih baik.

            </p>

            <div className="vad-eco-footer">

              <span>Electric Mobility</span>

              <ArrowUpRight size={16} />

            </div>

          </div>

          <div className="vad-sidebar-footer">

            <span className="vad-system-dot" />

            <span>VoltRide Admin</span>

            <small>v1.0</small>

          </div>

        </div>

      </aside>

      {/* MAIN */}

      <main className="vad-main">

        {/* HEADER */}

        <header className="vad-header">

          <div className="vad-header-left">

            <button
              type="button"
              className="vad-icon-button vad-menu-toggle"
              onClick={toggleSidebar}
              aria-label="Toggle sidebar"
            >

              <Menu size={23} />

            </button>

            <div className="vad-header-divider" />

            <div className="vad-header-title">

              <h1>{view}</h1>

              <p>{pageDescriptions[view]}</p>

            </div>

          </div>

          <div className="vad-header-actions">

            <button
              type="button"
              className="vad-icon-button vad-theme-button"
              title="Ganti tema"
              onClick={toggleTheme}
            >

              {theme === "dark" ? (

                <Sun size={21} />

              ) : (

                <Moon size={21} />

              )}

            </button>

            <div className="vad-header-divider" />

            {/* PROFILE DROPDOWN */}

            <div
            className="vad-profile-dropdown"
            ref={profileRef}
            >
            {/* PROFILE TRIGGER */}

            <button
                type="button"
                className={
                "vad-profile-trigger " +
                (profileOpen ? "active" : "")
                }
                onClick={() =>
                setProfileOpen((previous) => !previous)
                }
                aria-expanded={profileOpen}
                aria-label="Buka menu profil"
            >
                <div className="vad-avatar">
                {getInitial(adminName)}
                </div>

                <div className="vad-profile-trigger-info">
                <strong>{adminName}</strong>
                <small>Administrator</small>
                </div>

                <ChevronDown
                size={17}
                className={profileOpen ? "rotate" : ""}
                />
            </button>

            {/* PROFILE MENU */}

            {profileOpen && (
                <div className="vad-dropdown-menu">

                {/* ACCOUNT INFORMATION */}

                <div className="vad-dropdown-header">
                    <div className="vad-avatar large">
                    {getInitial(adminName)}
                    </div>

                    <div className="vad-dropdown-account">
                    <strong>{adminName}</strong>

                    <small>{adminEmail}</small>

                    <span className="vad-admin-badge">
                        <ShieldCheck size={13} />
                        Administrator
                    </span>
                    </div>
                </div>

                <div className="vad-dropdown-divider" />

                {/* PROFILE BUTTON */}

                <button
                    type="button"
                    className="vad-dropdown-item"
                    onClick={() => navigate("Profil")}
                >
                    <div className="vad-dropdown-icon">
                    <User size={19} />
                    </div>

                    <div className="vad-dropdown-text">
                    <strong>Profil Saya</strong>
                    </div>

                    <ChevronRight
                    size={16}
                    className="vad-dropdown-arrow"
                    />
                </button>

                {/* THEME BUTTON */}

                <button
                    type="button"
                    className="vad-dropdown-item"
                    onClick={toggleTheme}
                >
                    <div className="vad-dropdown-icon">
                    {theme === "dark" ? (
                        <Sun size={19} />
                    ) : (
                        <Moon size={19} />
                    )}
                    </div>

                    <div className="vad-dropdown-text">
                    <strong>
                        {theme === "dark"
                        ? "Mode Terang"
                        : "Mode Gelap"}
                    </strong>
                    </div>

                    <ChevronRight
                    size={16}
                    className="vad-dropdown-arrow"
                    />
                </button>

                <div className="vad-dropdown-divider" />

                {/* LOGOUT BUTTON */}

                <button
                    type="button"
                    className="vad-dropdown-item danger"
                    onClick={() => {
                    setProfileOpen(false);
                    setLogoutOpen(true);
                    }}
                >
                    <div className="vad-dropdown-icon">
                    <LogOut size={19} />
                    </div>

                    <div className="vad-dropdown-text">
                    <strong>Keluar</strong>
                    </div>
                </button>

                </div>
            )}
            </div>

          </div>

        </header>

        {/* CONTENT */}

        <div className="vad-content">

          {/* NOTIFICATION */}

          {notice && (

            <div
              role="status"
              className={
                "vad-notice " +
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
                onClick={() => setNotice(null)}
                aria-label="Tutup notifikasi"
              >

                <X size={18} />

              </button>

            </div>

          )}

          {/* LOADING */}

          {loading ? (

            <div className="vad-loading">

              <div className="vad-loading-icon">

                <Loader2
                  size={36}
                  className="vad-spin"
                />

              </div>

              <h3>Memuat Dashboard</h3>

              <p>
                Mengambil data dari Supabase...
              </p>

            </div>

          ) : dataError ? (

            <div className="vad-empty">

              <div className="vad-empty-icon">

                <AlertCircle size={32} />

              </div>

              <h3>Gagal Memuat Data</h3>

              <p>{dataError}</p>

              <button
                type="button"
                className="vad-primary"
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
              className="vad-page-transition"
            >

              {view === "Dashboard" &&
                renderDashboard()}

              {view === "Kelola Motor" &&
                renderMotors()}

              {view === "Data Penyewaan" &&
                renderRentals()}

              {view === "Data Customer" &&
                renderCustomers()}

              {view === "Profil" &&
                renderProfile()}

            </div>

          )}

          {/* FOOTER */}

          <footer className="vad-footer">

            <span>

              © {new Date().getFullYear()} VoltRide.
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

      {renderMotorModal()}

      {renderDeleteModal()}

      {renderLogoutModal()}

    </div>
  );
}