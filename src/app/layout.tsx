import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "SubTrack",
  description: "Tus suscripciones, cuánto gastás por mes y cuándo se renueva cada una.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className={`${geistSans.variable} bg-gray-50 font-sans text-gray-900 antialiased`}>
        {children}
      </body>
    </html>
  );
}
