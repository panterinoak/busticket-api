/** A travel date is interpreted as a calendar day in Peru (UTC-05:00). */
export function limitesDiaPeru(fecha: string): [Date,Date] | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || fecha<'0001-01-01' || fecha>='9999-12-31') return undefined;
  const inicio = new Date(fecha + 'T05:00:00.000Z');
  if (!Number.isFinite(inicio.valueOf()) || inicio.toISOString().slice(0,10)!==fecha) return undefined;
  return [inicio,new Date(inicio.valueOf()+86_400_000)];
}
export function claveRutas(): string { return 'busticket:v1:rutas'; }
