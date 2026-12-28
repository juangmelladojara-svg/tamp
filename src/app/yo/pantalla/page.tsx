import { sesionPortal } from "@/lib/yo/sesion";
import { fechaHoy } from "@/lib/yo/fecha";
import { cargarVault, haceCuanto, type FilaOficina } from "@/lib/yo/oficina";
import { COORDINADORES, esDelArea } from "@/lib/yo/equipo";
import { textoPlano } from "@/lib/yo/vault";
import Recargar from "./Recargar";

export const metadata = { title: "Pantalla" };
export const dynamic = "force-dynamic";

// ---------------------------------------------------------------------------
// Modo pantalla (yo.tamp.cl/pantalla): tablero para una TV siempre encendida.
// Sin botones ni menú: muestra, por coordinador, sus notas activas, las tareas
// abiertas y el próximo paso, más los avisos del día. Se recarga sola (ver
// Recargar.tsx), así que basta con dejarla abierta a pantalla completa.
// ---------------------------------------------------------------------------

const ARCHIVADA = /^(99 - Archivo|Plantillas)\//;
// Resúmenes que Claude Duet escribe cada noche, uno por proyecto. Cuando un
// coordinador tiene alguno, la tarjeta muestra solo eso: las notas del baúl
// quedan como archivo y sus tareas viejas no tapan lo actual.
const DUET = "00 - Duet/";
const esDuet = (n: FilaOficina) => n.ruta.startsWith(DUET);
const CERRADOS = ["completado", "terminado", "archivado", "cancelado"];
const txt = (v: unknown) => (typeof v === "string" ? v : null);
const fechaCL = (iso: string) => iso.slice(0, 10).split("-").reverse().slice(0, 2).join("-");

type Paso = { texto: string; fecha?: string; nota: string };

function pasos(notas: FilaOficina[]): Paso[] {
  return notas
    .flatMap((n) => n.tareas.map((t) => ({ texto: textoPlano(t.texto), fecha: t.fecha, nota: n.titulo })))
    .sort((a, b) => (a.fecha ?? "9999").localeCompare(b.fecha ?? "9999"));
}

export default async function Pantalla() {
  await sesionPortal();
  const filas = await cargarVault();
  const hoy = fechaHoy();
  const vivas = filas.filter((n) => !ARCHIVADA.test(n.ruta));
  const duet = filas.filter(esDuet);
  const conDuet = duet.length > 0;
  const deCarga = conDuet ? duet : filas;
  const ultimaCarga = deCarga.reduce<string | null>((m, n) => (!m || n.sincronizado_en > m ? n.sincronizado_en : m), null);
  const conEstructuraNueva = conDuet || filas.some((n) => n.ruta.startsWith("01 - Activo/"));

  // Avisos: pagos y metas con fecha pasada, y tareas con fecha de hoy o antes.
  const avisos: string[] = [];
  for (const n of vivas) {
    if (txt(n.meta.tipo) === "prestamo" && txt(n.meta.estado) === "activo" && (txt(n.meta.proximo_pago) ?? "9") < hoy)
      avisos.push(`Pago con fecha pasada: ${n.titulo}`);
    const meta = txt(n.meta.fecha_objetivo);
    if (meta && meta < hoy && !CERRADOS.includes(txt(n.meta.estado) ?? "")) avisos.push(`Meta vencida: ${n.titulo}`);
  }
  for (const p of pasos(conDuet ? duet : vivas)) if (p.fecha && p.fecha <= hoy) avisos.push(`${p.fecha < hoy ? "Atrasada" : "Hoy"}: ${p.texto}`);

  const areas = COORDINADORES.map((c) => {
    const suyas = filas.filter((n) => esDelArea(c, n));
    const deDuet = suyas.filter(esDuet);
    // Los resúmenes de Duet van del proyecto con movimiento más reciente al más antiguo.
    const recientes = [...deDuet].sort((x, y) => (y.modificado ?? "").localeCompare(x.modificado ?? ""));
    const activas = deDuet.length ? recientes : suyas.filter((n) => !ARCHIVADA.test(n.ruta));
    const proximos = pasos(activas).slice(0, 3);
    const ultimo = activas.reduce<string | null>((m, n) => (n.modificado && (!m || n.modificado > m) ? n.modificado : m), null);
    return { c, activas, soloBaul: conDuet && !deDuet.length, archivadas: suyas.length - activas.length, tareas: activas.reduce((s, n) => s + n.tareas.length, 0), proximos, ultimo };
  });

  return (
    <main className="flex h-dvh flex-col gap-5 overflow-hidden p-6 lg:p-8">
      <Recargar />
      <header className="flex items-end justify-between gap-6">
        <div>
          <p className="text-sm uppercase tracking-[0.3em] text-indigo-200/60">Coordinación de proyectos</p>
          <h1 className="font-display text-4xl font-semibold tracking-tight text-white lg:text-5xl">
            {new Intl.DateTimeFormat("es-CL", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Santiago" }).format(new Date())}
          </h1>
        </div>
        <p className={`text-right text-base ${!ultimaCarga || !conEstructuraNueva ? "text-amber-300" : "text-slate-400"}`}>
          {ultimaCarga ? `${conDuet ? "Actualizado desde Duet" : "Notas cargadas"} ${haceCuanto(ultimaCarga)}` : "Aún no hay notas cargadas"}
          {ultimaCarga && !conEstructuraNueva && <span className="block">Falta cargar el baúl con su estructura nueva</span>}
        </p>
      </header>

      {avisos.length > 0 && (
        <section className="rounded-3xl border border-amber-300/30 bg-amber-300/10 px-6 py-4">
          <ul className="flex flex-wrap gap-x-8 gap-y-2 text-lg text-amber-100">
            {avisos.slice(0, 6).map((a, i) => (
              <li key={i} className="truncate">{a}</li>
            ))}
            {avisos.length > 6 && <li className="text-amber-200/70">y {avisos.length - 6} más</li>}
          </ul>
        </section>
      )}

      <section className="grid min-h-0 flex-1 grid-cols-2 gap-4 lg:grid-cols-4">
        {areas.map(({ c, activas, soloBaul, archivadas, tareas, proximos, ultimo }) => (
          <article key={c.id} className="flex min-h-0 flex-col gap-3 overflow-hidden rounded-3xl border border-white/10 bg-white/[0.04] p-5" style={{ borderTopColor: c.color, borderTopWidth: 4 }}>
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="truncate text-2xl font-semibold text-white">{c.nombre}</h2>
              <span className="shrink-0 text-3xl font-semibold tabular-nums" style={{ color: c.color }}>{tareas}</span>
            </div>
            <p className="text-sm text-slate-400">
              {activas.length ? activas.map((n) => n.titulo).join(" · ") : "Sin notas activas"}
              {!conDuet && archivadas > 0 && <span className="text-slate-600"> · {archivadas} archivadas</span>}
              {soloBaul && <span className="text-slate-600"> · solo baúl, sin resumen de Duet</span>}
            </p>
            <ul className="min-h-0 flex-1 space-y-2 overflow-hidden text-base text-slate-200">
              {proximos.length ? (
                proximos.map((p, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: c.color }} />
                    <span className="line-clamp-2">
                      {p.fecha && <span className={p.fecha <= hoy ? "text-amber-300" : "text-slate-400"}>{fechaCL(p.fecha)} · </span>}
                      {p.texto}
                    </span>
                  </li>
                ))
              ) : (
                <li className="text-slate-500">Sin tareas abiertas</li>
              )}
            </ul>
            <p className="text-xs text-slate-500">{ultimo ? `Último movimiento ${haceCuanto(ultimo)}` : "Sin movimientos"}</p>
          </article>
        ))}
      </section>
    </main>
  );
}
