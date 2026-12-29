// Dibujo del mapa con aspecto de universo: cada grupo es una nebulosa y cada
// nota una estrella. Funciones puras sobre un contexto 2D.

type Ctx = CanvasRenderingContext2D;

/** "#rrggbb" + opacidad 0..1 → "rgba(...)". */
export function rgba(hex: string, a: number): string {
  const n = parseInt(hex.slice(1, 7), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${Math.max(0, Math.min(1, a))})`;
}

export type Nebulosa = { x: number; y: number; radio: number; color: string; semilla: number; fuerza: number };

/**
 * Nube de color detrás de cada grupo: varias manchas suaves que se suman con
 * luz, desplazadas según la semilla para que no salgan círculos perfectos.
 */
export function dibujarNebulosas(ctx: Ctx, nebulosas: Nebulosa[]) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const nb of nebulosas) {
    const r = Math.max(40, nb.radio);
    for (let k = 0; k < 4; k++) {
      const ang = nb.semilla * 6.283 + k * 1.9;
      const desv = r * (k === 0 ? 0 : 0.35 + 0.1 * k);
      const cx = nb.x + Math.cos(ang) * desv;
      const cy = nb.y + Math.sin(ang) * desv * 0.7;
      const rr = r * (k === 0 ? 1.25 : 0.75 - 0.08 * k);
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rr);
      const a = (k === 0 ? 0.11 : 0.08) * nb.fuerza;
      g.addColorStop(0, rgba(nb.color, a));
      g.addColorStop(0.45, rgba(nb.color, a * 0.45));
      g.addColorStop(1, rgba(nb.color, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, rr, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/**
 * Estrella: brillo amplio del color del grupo, núcleo casi blanco y, en las
 * notas principales, un destello en cruz.
 */
export function dibujarEstrella(ctx: Ctx, x: number, y: number, r: number, color: string, brillo: number, destello: boolean) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const halo = ctx.createRadialGradient(x, y, 0, x, y, r * 4.5);
  halo.addColorStop(0, rgba(color, 0.45 * brillo));
  halo.addColorStop(0.25, rgba(color, 0.16 * brillo));
  halo.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, r * 4.5, 0, Math.PI * 2);
  ctx.fill();

  if (destello) {
    const largo = r * 5;
    for (const [dx, dy] of [
      [1, 0],
      [0, 1],
    ]) {
      const g = ctx.createLinearGradient(x - dx * largo, y - dy * largo, x + dx * largo, y + dy * largo);
      g.addColorStop(0, rgba(color, 0));
      g.addColorStop(0.5, rgba("#ffffff", 0.55 * brillo));
      g.addColorStop(1, rgba(color, 0));
      ctx.strokeStyle = g;
      ctx.lineWidth = Math.max(0.6, r * 0.18);
      ctx.beginPath();
      ctx.moveTo(x - dx * largo, y - dy * largo);
      ctx.lineTo(x + dx * largo, y + dy * largo);
      ctx.stroke();
    }
  }

  const nucleo = ctx.createRadialGradient(x, y, 0, x, y, r);
  nucleo.addColorStop(0, rgba("#ffffff", 0.95 * brillo));
  nucleo.addColorStop(0.35, rgba(color, 0.85 * brillo));
  nucleo.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = nucleo;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Centro y tamaño de la nebulosa de cada grupo, en coordenadas de pantalla. */
export function calcularNebulosas(
  puntos: { x: number; y: number; grupo: string; color: string; principal: boolean }[],
  semillaDe: (grupo: string) => number,
): Nebulosa[] {
  const acc = new Map<string, { sx: number; sy: number; n: number; color: string; principal: boolean; pts: { x: number; y: number }[] }>();
  for (const p of puntos) {
    const a = acc.get(p.grupo) ?? { sx: 0, sy: 0, n: 0, color: p.color, principal: p.principal, pts: [] };
    a.sx += p.x;
    a.sy += p.y;
    a.n += 1;
    a.pts.push(p);
    acc.set(p.grupo, a);
  }
  const out: Nebulosa[] = [];
  // Con muchos grupos las nubes se suman y blanquean el centro: se atenúan.
  const atenua = Math.min(1, 3 / Math.sqrt(Math.max(1, acc.size)));
  for (const [grupo, a] of acc) {
    const cx = a.sx / a.n;
    const cy = a.sy / a.n;
    let suma = 0;
    for (const q of a.pts) suma += Math.hypot(q.x - cx, q.y - cy);
    const radio = (a.n > 1 ? (suma / a.n) * 1.6 : 0) + 34;
    out.push({ x: cx, y: cy, radio, color: a.color, semilla: semillaDe(grupo), fuerza: (a.principal ? 1 : 0.6) * atenua });
  }
  return out;
}
