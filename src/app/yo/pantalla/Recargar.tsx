"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const CADA_MIN = 5 * 60 * 1000; // datos frescos
const CADA_HORAS = 6 * 60 * 60 * 1000; // recarga completa: toma versiones nuevas de la página

// Mantiene viva la pantalla de la TV: refresca los datos, recarga entera cada
// tantas horas y pide al navegador que no apague la pantalla, si lo permite.
export default function Recargar() {
  const router = useRouter();

  useEffect(() => {
    const datos = setInterval(() => router.refresh(), CADA_MIN);
    const completa = setTimeout(() => window.location.reload(), CADA_HORAS);

    let bloqueo: { release: () => Promise<void> } | null = null;
    const pedirBloqueo = async () => {
      try {
        const wl = (navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } }).wakeLock;
        if (wl && document.visibilityState === "visible") bloqueo = await wl.request("screen");
      } catch {
        // El navegador no lo permite: la TV usará su propio ahorro de energía.
      }
    };
    const alVolver = () => {
      if (document.visibilityState === "visible") {
        router.refresh();
        pedirBloqueo();
      }
    };
    pedirBloqueo();
    document.addEventListener("visibilitychange", alVolver);

    return () => {
      clearInterval(datos);
      clearTimeout(completa);
      document.removeEventListener("visibilitychange", alVolver);
      bloqueo?.release().catch(() => {});
    };
  }, [router]);

  return null;
}
