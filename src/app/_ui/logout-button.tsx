"use client";

import { useRouter } from "next/navigation";
import { secondaryButtonClass } from "./styles";

/** RF-05: cierra la sesión en el servidor y vuelve al login. */
export function LogoutButton() {
  const router = useRouter();

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  return (
    <button type="button" onClick={logout} className={secondaryButtonClass}>
      Cerrar sesión
    </button>
  );
}
