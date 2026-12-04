"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { errorMessagesFrom, FALLBACK_MESSAGE } from "./error-messages";
import { buttonClass, inputClass, labelClass } from "./styles";

type Mode = "register" | "login";

const COPY = {
  register: {
    title: "Crear cuenta",
    submit: "Crear cuenta",
    switchText: "¿Ya tenés cuenta?",
    switchLink: "Iniciar sesión",
    switchHref: "/login",
    passwordAutoComplete: "new-password",
  },
  login: {
    title: "Iniciar sesión",
    submit: "Iniciar sesión",
    switchText: "¿Todavía no tenés cuenta?",
    switchLink: "Crear una cuenta",
    switchHref: "/register",
    passwordAutoComplete: "current-password",
  },
} as const;

function postJson(url: string, body: unknown): Promise<Response> {
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

/**
 * RF-04 / RF-05: registro e inicio de sesión contra la API. Al registrarse también inicia
 * sesión, así el usuario entra directo a sus suscripciones. Las reglas las valida el
 * servidor (RNF-04); el formulario solo muestra sus mensajes.
 */
export function AuthForm({ mode }: { mode: Mode }) {
  const copy = COPY[mode];
  const router = useRouter();
  const [errors, setErrors] = useState<string[]>([]);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const credentials = {
      email: String(form.get("email")),
      password: String(form.get("password")),
    };

    setPending(true);
    setErrors([]);
    try {
      const steps =
        mode === "register" ? ["/api/auth/register", "/api/auth/login"] : ["/api/auth/login"];
      for (const url of steps) {
        const response = await postJson(url, credentials);
        if (!response.ok) {
          setErrors(errorMessagesFrom(await response.json().catch(() => null)));
          return;
        }
      }
      router.replace("/subscriptions");
      router.refresh();
    } catch {
      setErrors([FALLBACK_MESSAGE]);
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-sm flex-col justify-center gap-6 px-4">
      <div>
        <p className="text-sm font-semibold text-blue-800">SubTrack</p>
        <h1 className="text-2xl font-bold text-gray-900">{copy.title}</h1>
      </div>

      {/* noValidate: las reglas y sus mensajes vienen del servidor, igual para todos los clientes. */}
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <label htmlFor="email" className={labelClass}>
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            className={inputClass}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="password" className={labelClass}>
            Contraseña
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete={copy.passwordAutoComplete}
            required
            className={inputClass}
          />
          {mode === "register" && <p className="text-sm text-gray-700">Al menos 8 caracteres.</p>}
        </div>

        {/* Siempre montado, para que los lectores de pantalla anuncien los errores al aparecer. */}
        <div
          role="alert"
          className={
            errors.length > 0
              ? "rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-800"
              : ""
          }
        >
          {errors.length > 0 && (
            <ul className="flex flex-col gap-1">
              {errors.map((message) => (
                <li key={message}>{message}</li>
              ))}
            </ul>
          )}
        </div>

        <button type="submit" disabled={pending} className={buttonClass}>
          {copy.submit}
        </button>
      </form>

      <p className="text-sm text-gray-700">
        {copy.switchText}{" "}
        <Link
          href={copy.switchHref}
          className="font-semibold text-blue-800 underline underline-offset-2"
        >
          {copy.switchLink}
        </Link>
      </p>
    </main>
  );
}
