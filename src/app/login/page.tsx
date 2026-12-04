import type { Metadata } from "next";
import { AuthForm } from "../_ui/auth-form";

export const metadata: Metadata = { title: "Iniciar sesión · SubTrack" };

interface PageProps {
  searchParams: Promise<{ account?: string | string[] }>;
}

/** RF-05: inicio de sesión. Después de borrar la cuenta (RF-16), lo confirma. */
export default async function LoginPage({ searchParams }: PageProps) {
  const deleted = (await searchParams).account === "deleted";
  return (
    <AuthForm
      mode="login"
      notice={deleted ? "Tu cuenta y todos sus datos se borraron." : undefined}
    />
  );
}
