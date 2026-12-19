import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/Navbar";
import { AuthProvider } from "@/components/auth/AuthProvider";
import { Toaster } from "sonner";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Nexivra — AI-Powered Professional & Alumni Ecosystem",
  description:
    "Connect professionals, alumni, startups, mentors, and recruiters on one secure, intelligent networking platform.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <AuthProvider>
      <html lang="en">
        <body className={`${inter.className} min-h-screen flex flex-col bg-[#F4F2EE]`}>
          <Navbar />
          <div className="flex-1 w-full">
            <main className="max-w-6xl mx-auto">
              {children}
              <Toaster position="top-right" richColors closeButton />
            </main>
          </div>
        </body>
      </html>
    </AuthProvider>
  );
}
