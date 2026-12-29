// Acomodo del mapa del vault: una simulación de fuerzas que se calcula entera
// antes de dibujar, con azar fijo, para que el mapa abra siempre quieto y igual.

export type PuntoGrafo = { x: number; y: number; vx: number; vy: number; r: number; grupo: string; fijo: boolean };
export type Ancla = { x: number; y: number };

/** Grupo de color de una nota: el archivo se separa por su carpeta antigua (03 - Proyectos, 05 - Salud…). */
export function grupoDe(ruta: string, carpeta: string): string {
  const partes = ruta.split("/");
  if (carpeta === "99 - Archivo" && partes.length >= 3) return partes[1];
  return carpeta;
}

/** Notas "vivas": lo de Duet, el inicio, lo activo y el diario. Van con nombre y algo más grandes. */
export function esPrincipal(carpeta: string): boolean {
  return carpeta !== "99 - Archivo" && carpeta !== "Plantillas";
}

function semilla(s: string): number {
  let h = 2166136261;
  for (const ch of s) {
    h ^= ch.codePointAt(0) ?? 0;
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Generador con semilla (mulberry32): mismo resultado en cada apertura. */
export function azar(texto: string): () => number {
  let a = semilla(texto);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Un paso de la simulación. Cada grupo tiene un ancla que junta sus notas, aunque no tengan enlaces. */
export function pasoFuerzas(
  nodos: PuntoGrafo[],
  visible: (i: number) => boolean,
  aristas: [number, number][],
  anclas: Map<string, Ancla>,
  alpha: number,
  rnd: () => number,
) {
  const vis: number[] = [];
  for (let i = 0; i < nodos.length; i++) if (visible(i)) vis.push(i);

  for (let a = 0; a < vis.length; a++) {
    const A = nodos[vis[a]];
    for (let b = a + 1; b < vis.length; b++) {
      const B = nodos[vis[b]];
      let dx = A.x - B.x;
      let dy = A.y - B.y;
      let d2 = dx * dx + dy * dy;
      if (d2 < 1) {
        dx = rnd() - 0.5;
        dy = rnd() - 0.5;
        d2 = 1;
      }
      // Entre grupos distintos empuja un poco más, para que los colores no se mezclen.
      const d = Math.sqrt(d2);
      let f = ((A.grupo === B.grupo ? 6500 : 8000) * alpha) / d2;
      // Choque: dos puntos nunca quedan encima, con aire para el nombre.
      const minimo = A.r + B.r + 78;
      if (d < minimo) f += (minimo - d) * 0.5;
      dx = (dx / d) * f;
      dy = (dy / d) * f;
      A.vx += dx;
      A.vy += dy;
      B.vx -= dx;
      B.vy -= dy;
    }
  }
  for (const [i, j] of aristas) {
    if (!visible(i) || !visible(j)) continue;
    const A = nodos[i];
    const B = nodos[j];
    const dx = B.x - A.x;
    const dy = B.y - A.y;
    const d = Math.hypot(dx, dy) || 1;
    const f = (d - 135) * 0.022 * alpha;
    A.vx += (dx / d) * f;
    A.vy += (dy / d) * f;
    B.vx -= (dx / d) * f;
    B.vy -= (dy / d) * f;
  }
  for (const i of vis) {
    const n = nodos[i];
    const an = anclas.get(n.grupo);
    if (an) {
      n.vx += (an.x - n.x) * 0.017 * alpha;
      n.vy += (an.y - n.y) * 0.017 * alpha;
    }
    n.vx -= n.x * 0.004 * alpha;
    n.vy -= n.y * 0.004 * alpha;
    if (n.fijo) {
      n.vx = n.vy = 0;
      continue;
    }
    n.vx *= 0.8;
    n.vy *= 0.8;
    n.x += n.vx;
    n.y += n.vy;
  }
}

/**
 * Acomoda las notas visibles desde cero y devuelve las anclas de cada grupo.
 * Todo con azar fijo: el mismo conjunto de notas y la misma forma de pantalla dan el mismo mapa.
 */
export function acomodar(
  nodos: PuntoGrafo[],
  rutas: string[],
  visible: (i: number) => boolean,
  aristas: [number, number][],
  aspecto = 1,
  vueltas = 420,
): Map<string, Ancla> {
  const cuenta = new Map<string, number>();
  for (let i = 0; i < nodos.length; i++) if (visible(i)) cuenta.set(nodos[i].grupo, (cuenta.get(nodos[i].grupo) ?? 0) + 1);
  // Grupos grandes primero, repartidos en círculo; con uno solo, al centro.
  const grupos = [...cuenta.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([g]) => g);
  const total = [...cuenta.values()].reduce((s, n) => s + n, 0);
  const radio = grupos.length <= 1 ? 0 : Math.min(700, 160 + grupos.length * 30 + Math.sqrt(total) * 14);
  const anclas = new Map<string, Ancla>();
  grupos.forEach((g, k) => {
    const ang = (k / grupos.length) * Math.PI * 2 - Math.PI / 2;
    // Las anclas siguen la forma de la pantalla: más anchas en un monitor o una tele.
    const estira = Math.pow(Math.min(2, Math.max(0.6, aspecto)), 0.8);
    anclas.set(g, { x: Math.cos(ang) * radio * estira, y: (Math.sin(ang) * radio) / estira });
  });

  for (let i = 0; i < nodos.length; i++) {
    if (!visible(i)) continue;
    const n = nodos[i];
    const an = anclas.get(n.grupo) ?? { x: 0, y: 0 };
    const r = azar(rutas[i]);
    n.x = an.x + (r() - 0.5) * 60;
    n.y = an.y + (r() - 0.5) * 60;
    n.vx = n.vy = 0;
  }

  const rnd = azar("mapa");
  let alpha = 1;
  for (let v = 0; v < vueltas; v++) {
    pasoFuerzas(nodos, visible, aristas, anclas, alpha, rnd);
    alpha *= 0.99;
  }
  for (const n of nodos) n.vx = n.vy = 0;
  return anclas;
}

/** Cámara que encuadra las notas visibles dentro del área libre de la pantalla. */
export function encuadre(
  nodos: { x: number; y: number; r: number }[],
  visible: (i: number) => boolean,
  area: { izq: number; der: number; arriba: number; abajo: number },
): { x: number; y: number; k: number } {
  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  for (let i = 0; i < nodos.length; i++) {
    if (!visible(i)) continue;
    const n = nodos[i];
    x0 = Math.min(x0, n.x - n.r);
    x1 = Math.max(x1, n.x + n.r);
    y0 = Math.min(y0, n.y - n.r);
    // Espacio para el nombre bajo el punto.
    y1 = Math.max(y1, n.y + n.r + 18);
  }
  const ancho = area.der - area.izq;
  const alto = area.abajo - area.arriba;
  if (!isFinite(x0)) return { x: area.izq + ancho / 2, y: area.arriba + alto / 2, k: 1 };
  // Margen lateral para que los nombres largos no se corten.
  const k = Math.max(0.3, Math.min(1, (ancho - 140) / Math.max(1, x1 - x0), (alto - 40) / Math.max(1, y1 - y0)));
  return {
    x: area.izq + ancho / 2 - ((x0 + x1) / 2) * k,
    y: area.arriba + alto / 2 - ((y0 + y1) / 2) * k,
    k,
  };
}

/** Tamaño del punto: crece con las conexiones, con tope para que los centros no tapen todo. */
export function radioNodo(carpeta: string, conexiones: number): number {
  return (esPrincipal(carpeta) ? 4.5 : 3) + Math.min(6, Math.sqrt(conexiones) * 1.5);
}
