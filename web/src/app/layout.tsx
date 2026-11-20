import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppShell } from "@/components/layout/AppShell";
import { ToastContainer } from "@/components/ui/Toast";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export const metadata: Metadata = {
  title: "R-MARS — Regional Maintenance & Automated Reporting System",
  description: "Organize monthly reporting workflows, generate official reports, and manage device maintenance records.",
  icons: {
    icon: "/pgncom_logo.png",
    shortcut: "/pgncom_logo.png",
    apple: "/pgncom_logo.png",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">
        <AppShell>{children}</AppShell>
        <ToastContainer />
      </body>
    </html>
  );
}
