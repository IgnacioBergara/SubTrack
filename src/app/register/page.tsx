import type { Metadata } from "next";
import { AuthForm } from "../_ui/auth-form";

export const metadata: Metadata = { title: "Crear cuenta · SubTrack" };

/** RF-04: registro. */
export default function RegisterPage() {
  return <AuthForm mode="register" />;
}
