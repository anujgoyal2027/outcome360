import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "Outcome360 | OBE & Accreditation Platform - Lovely Professional University",
  description:
    "Outcome-Based Education (OBE) and NBA/NAAC Accreditation Management Platform for Lovely Professional University",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className={`${plusJakarta.className} min-h-full flex flex-col bg-[#F6F7F9] text-slate-900`}>
        {children}
      </body>
    </html>
  );
}
