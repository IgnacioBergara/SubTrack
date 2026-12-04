import type { Metadata } from "next";
import { AuthForm } from "../_ui/auth-form";

export const metadata: Metadata = { title: "Iniciar sesión · SubTrack" };

/** RF-05: inicio de sesión. */
export default function LoginPage() {
  return <AuthForm mode="login" />;
}
