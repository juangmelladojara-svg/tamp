import { sesionPortal } from "@/lib/yo/sesion";
import { DIAS, HORAS_PROYECTO_SEMANA, ahoraEnChile, bloquesDelDia, enCurso, type Bloque, type Tipo } from "@/lib/yo/semana";

export const metadata = { title: "Semana" };

const COLOR: Record<Tipo, string> = {
  trabajo: "border-l-slate-400",
  proyecto: "border-l-amber-300",
  traslado: "border-l-sky-400",
  comida: "border-l-emerald-400",
  liviano: "border-l-indigo-300",
};

function horario(b: Bloque) {
  if (b.flexible) return "Hora libre";
  return b.fin ? `${b.inicio} – ${b.fin}` : `Desde ${b.inicio}`;
}

export default async function Semana() {
  await sesionPortal();
  const { dia: hoy, hora } = ahoraEnChile();

  return (
    <>
      <h1 className="font-display text-3xl font-semibold tracking-tight text-white md:text-4xl">Semana</h1>
      <p className="mt-2 text-slate-400">
        Lunes a viernes. {HORAS_PROYECTO_SEMANA} h de Imperio Agéntico a la semana, dentro de la jornada; la noche queda liviana.
      </p>

      <div className="mt-8 grid gap-4">
        {DIAS.map((nombre, i) => {
          const esHoy = i === hoy;
          return (
            <section
              key={nombre}
              className={`rounded-3xl border p-5 backdrop-blur ${
                esHoy ? "border-indigo-300/50 bg-indigo-400/[0.08]" : "border-white/10 bg-white/[0.04]"
              }`}
            >
              <h2 className="mb-3 flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-indigo-200/70">
                {nombre}
                {esHoy && <span className="rounded-full bg-indigo-400 px-2 py-0.5 text-[10px] font-medium tracking-normal text-[#05060f]">Hoy</span>}
              </h2>
              <ul className="grid gap-2">
                {bloquesDelDia(i).map((b) => {
                  const ahora = esHoy && !b.flexible && enCurso(b, hora);
                  return (
                    <li
                      key={b.titulo}
                      className={`flex flex-wrap items-baseline gap-x-4 gap-y-1 rounded-2xl border-l-4 bg-white/[0.03] px-4 py-3 ${COLOR[b.tipo]} ${
                        b.flexible ? "ml-6" : ""
                      } ${ahora ? "ring-1 ring-indigo-300/60" : ""}`}
                    >
                      <span className="w-32 shrink-0 font-mono text-sm text-slate-400">{horario(b)}</span>
                      <span className="min-w-0 flex-1">
                        <span className="text-slate-100">{b.titulo}</span>
                        {ahora && <span className="ml-2 text-xs text-indigo-200">· ahora</span>}
                        {b.nota && <span className="block text-sm text-slate-500">{b.nota}</span>}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}
