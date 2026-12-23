import type { Metadata } from "next";
import Link from "next/link";
import { ClerkProvider } from "@clerk/nextjs";
import { AppShell } from "@/components/app-shell";
import "./globals.css";

export const metadata: Metadata = {
  title: "Invoice AI",
  description: "AI-powered invoice builder and management system",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <AppShell>
          <ClerkProvider>{children}</ClerkProvider>
          <footer className="flex justify-center gap-4 p-4 text-sm text-slate-500 print:hidden">
            <Link href="/privacy">Privacy</Link>
            <Link href="/terms">Terms</Link>
          </footer>
        </AppShell>
      </body>
    </html>
  );
}
