
# 💰 Rupiah Finance Tracker

A modern and responsive personal finance management application designed to help users track income, expenses, and manage their finances in Indonesian Rupiah (IDR).

Built with Next.js, featuring an interactive dashboard, responsive navigation, light and dark modes, and optional Supabase integration for secure cloud storage.

## ✨ Features

- Income and expense management
- Financial overview and interactive charts
- Transaction history
- Indonesian Rupiah (IDR) currency formatting
- Responsive desktop and mobile layouts
- Light and dark mode
- Local storage support for demo mode
- Supabase database integration
- Email and password authentication
- Secure user-specific data access

## 🛠️ Tech Stack

- Next.js
- React
- TypeScript
- CSS
- Lucide React
- Recharts
- Supabase

## 🚀 Getting Started

### 1. Project Setup

Copy the following files and directories into your existing Next.js project root:

- `app/`
- `lib/`
- `supabase/`
- `.env.example`

Replace the existing `app/page.tsx`, `app/layout.tsx`, and `app/globals.css` files.

If your project uses the `src/` directory, place `app/` and `lib/` inside `src/`.

Keep your existing `package.json` and Next.js configuration.

### 2. Install Dependencies

```bash
npm install lucide-react recharts @supabase/supabase-js
```

### 3. Run the Application

```bash
npm run dev
```

Open your browser and navigate to:

http://localhost:3000

## 🎮 Demo Mode

The application can run without a Supabase configuration.

In demo mode:

- Data is stored locally using browser localStorage.
- Example transactions are provided.
- No database connection is required.
- Data remains specific to the current browser.

Demo transactions are not automatically migrated to Supabase.

## 🗄️ Supabase Configuration

To enable authentication and cloud database storage:

1. Create a project at https://supabase.com.
2. Open the Supabase SQL Editor.
3. Execute the SQL script located in `supabase/schema.sql`.
4. Copy `.env.example` to `.env.local`.
5. Configure your Supabase environment variables.

```env
NEXT_PUBLIC_SUPABASE_URL=your_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_public_key
```

6. Restart the development server.
7. Register or sign in using your email and password.

Configure email confirmation and redirect URLs through the Supabase Authentication dashboard.

Ensure the environment variable names match your application's configuration.

## 🔐 Security

- Row Level Security (RLS) restricts access to each user's own financial records.
- Only use the public anon or publishable key on the client side.
- Never expose the Supabase service role key.
- Never commit `.env.local` to version control.
- Test data isolation using at least two different accounts before deploying to production.

## 🌐 Deployment

This application can be deployed using Vercel.

Make sure to configure the required environment variables in your deployment settings when using Supabase.

## 📌 Project Purpose

Rupiah Finance Tracker aims to simplify personal financial management through a clean, intuitive, and accessible user experience across desktop and mobile devices.

---

Built with Next.js & Supabase.
