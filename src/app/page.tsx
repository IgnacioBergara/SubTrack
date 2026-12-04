import { redirect } from "next/navigation";

/** La portada lleva a las suscripciones; esa página manda al login si no hay sesión. */
export default function Home() {
  redirect("/subscriptions");
}
