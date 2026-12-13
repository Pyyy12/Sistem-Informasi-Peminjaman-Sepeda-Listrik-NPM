import type { Metadata } from "next";
import type { ReactNode } from "react";

// =============================================
// GLOBAL STYLES
// =============================================

import "./globals.css";
import "./auth.css";
import "./admin.css";
import "./customer.css";

// =============================================
// WEBSITE METADATA
// =============================================

export const metadata: Metadata = {
  title: {
    default: "VoltRide — Smart Electric Mobility",
    template: "%s | VoltRide",
  },

  description:
    "VoltRide adalah platform penyewaan motor listrik yang modern, praktis, hemat, dan ramah lingkungan.",

  applicationName: "VoltRide",

  keywords: [
    "VoltRide",
    "Electric Mobility",
    "Electric Motor Rental",
    "Sewa Motor Listrik",
    "Rental Motor Listrik",
    "Transportasi Ramah Lingkungan",
    "Kendaraan Listrik",
  ],

  authors: [
    {
      name: "VoltRide",
    },
  ],

  creator: "VoltRide",
  publisher: "VoltRide",

  robots: {
    index: true,
    follow: true,
  },

  openGraph: {
    title: "VoltRide — Smart Electric Mobility",

    description:
      "Jelajahi kota tanpa emisi. Sewa motor listrik dengan mudah, praktis, dan hemat bersama VoltRide.",

    siteName: "VoltRide",
    locale: "id_ID",
    type: "website",
  },

  twitter: {
    card: "summary",

    title: "VoltRide — Smart Electric Mobility",

    description:
      "Ride smarter. Go greener. Mulai perjalanan ramah lingkungan bersama VoltRide.",
  },

  icons: {
    icon: "/favicon.ico",
    shortcut: "/favicon.ico",
  },

  formatDetection: {
    telephone: false,
    address: false,
    email: false,
  },
};



// =============================================
// ROOT LAYOUT
// =============================================

export default function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <html lang="id">
      <body>
        {children}
      </body>
    </html>
  );
}