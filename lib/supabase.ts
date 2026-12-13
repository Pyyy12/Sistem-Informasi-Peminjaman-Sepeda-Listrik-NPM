import { createClient } from "@supabase/supabase-js";

// =============================================
// SUPABASE CONFIGURATION
// =============================================

const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL;

const supabaseKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// =============================================
// VALIDATE ENVIRONMENT
// =============================================

if (!supabaseUrl || !supabaseKey) {
  throw new Error(
    "Konfigurasi Supabase belum lengkap. Periksa file .env.local."
  );
}

// =============================================
// SUPABASE CLIENT
// =============================================

export const supabase = createClient(
  supabaseUrl,
  supabaseKey,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  }
);

// =============================================
// USER ROLE
// =============================================

export type UserRole = "admin" | "customer";

// =============================================
// PROFILE TYPE
// =============================================

export interface Profile {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  avatar_url: string | null;
  role: UserRole;
  created_at: string;
  updated_at: string;
}

// =============================================
// MOTOR TYPE
// =============================================

export type MotorStatus =
  | "available"
  | "rented"
  | "maintenance"
  | "unavailable";

export interface Motor {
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
  status: MotorStatus;
  created_at: string;
  updated_at: string;
}

// =============================================
// RENTAL TYPE
// =============================================

export type RentalStatus =
  | "pending"
  | "active"
  | "completed"
  | "cancelled"
  | "expired";

export interface Rental {
  id: string;
  rental_code: string;
  user_id: string;
  motor_id: string;
  duration_minutes: number;
  price_per_30_minutes: number;
  total_price: number;
  start_time: string | null;
  end_time: string | null;
  completed_at: string | null;
  status: RentalStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

// =============================================
// PAYMENT TYPE
// =============================================

export type PaymentStatus =
  | "pending"
  | "paid"
  | "failed"
  | "expired"
  | "refunded";

export interface Payment {
  id: string;
  rental_id: string;
  payment_code: string;
  amount: number;
  payment_method:
    | "qris"
    | "bank_transfer"
    | "e_wallet";
  payment_status: PaymentStatus;
  transaction_id: string | null;
  qr_string: string | null;
  paid_at: string | null;
  expired_at: string | null;
  created_at: string;
  updated_at: string;
}

// =============================================
// NOTIFICATION TYPE
// =============================================

export interface Notification {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type:
    | "info"
    | "success"
    | "warning"
    | "error"
    | "rental"
    | "payment";
  is_read: boolean;
  created_at: string;
}

// =============================================
// GET CURRENT USER PROFILE
// =============================================

export async function getCurrentProfile(): Promise<Profile | null> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    throw authError;
  }

  if (!user) {
    return null;
  }

  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (error) {
    throw error;
  }

  return data as Profile;
}

// =============================================
// GET ALL MOTORS
// =============================================

export async function getMotors(): Promise<Motor[]> {
  const { data, error } = await supabase
    .from("motors")
    .select("*")
    .order("code", {
      ascending: true,
    });

  if (error) {
    throw error;
  }

  return (data || []) as Motor[];
}

// =============================================
// GET USER RENTALS
// =============================================

export async function getUserRentals(
  userId: string
): Promise<Rental[]> {
  const { data, error } = await supabase
    .from("rentals")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", {
      ascending: false,
    });

  if (error) {
    throw error;
  }

  return (data || []) as Rental[];
}

// =============================================
// FORMAT RUPIAH
// =============================================

export function formatRupiah(
  amount: number
): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

// =============================================
// LOGOUT
// =============================================

export async function logoutUser() {
  const { error } = await supabase.auth.signOut();

  if (error) {
    throw error;
  }
}