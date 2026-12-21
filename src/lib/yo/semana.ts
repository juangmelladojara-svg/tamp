// Planificación semanal de Juan (lunes a viernes).
// Para cambiar el plan se edita este archivo: BASE vale para todos los días y
// EXTRAS agrega bloques a un día puntual.

export type Tipo = "trabajo" | "proyecto" | "traslado" | "comida" | "liviano";

export type Bloque = {
  /** Hora de inicio "HH:MM" (hora de Chile). */
  inicio: string;
  /** Hora de término "HH:MM", o null si queda abierto (p. ej. hasta dormir). */
  fin: string | null;
  titulo: string;
  nota?: string;
  tipo: Tipo;
  /** Va dentro de otro bloque sin hora fija (p. ej. 1 h en un rato libre de la oficina). */
  flexible?: boolean;
};

export const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes"] as const;

const BASE: Bloque[] = [
  { inicio: "07:45", fin: "18:00", titulo: "Jornada laboral", nota: "Oficina.", tipo: "trabajo" },
  {
    inicio: "07:45",
    fin: "18:00",
    titulo: "Imperio Agéntico · 1 h",
    nota: "En un rato libre de la oficina.",
    tipo: "proyecto",
    flexible: true,
  },
  { inicio: "18:00", fin: "19:30", titulo: "Vuelta a casa", nota: "Llegada entre 19:00 y 19:30.", tipo: "traslado" },
  { inicio: "19:30", fin: "20:30", titulo: "Comida", nota: "Cerca de una hora.", tipo: "comida" },
  {
    inicio: "20:30",
    fin: null,
    titulo: "Noche liviana",
    nota: "Consultas y ponerse al día. Nada de trabajo pesado.",
    tipo: "liviano",
  },
];

/** Bloques extra por día (índice 0 = lunes). */
const EXTRAS: Partial<Record<number, Bloque[]>> = {};

export function bloquesDelDia(i: number): Bloque[] {
  return [...BASE, ...(EXTRAS[i] ?? [])].sort((a, b) => a.inicio.localeCompare(b.inicio) || Number(a.flexible) - Number(b.flexible));
}

export const HORAS_PROYECTO_SEMANA = DIAS.reduce(
  (total, _, i) => total + bloquesDelDia(i).filter((b) => b.tipo === "proyecto").length,
  0,
);

/** Día de la semana (0 = lunes … 6 = domingo) y hora "HH:MM" actuales en Chile. */
export function ahoraEnChile(): { dia: number; hora: string } {
  const partes = new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Santiago",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date());
  const valor = (t: string) => partes.find((p) => p.type === t)?.value ?? "";
  const dia = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(valor("weekday"));
  return { dia, hora: `${valor("hour").replace("24", "00")}:${valor("minute")}` };
}

export function enCurso(b: Bloque, hora: string): boolean {
  return hora >= b.inicio && (b.fin === null || hora < b.fin);
}
