export type MetodoPago = 'EFECTIVO' | 'TRANSFERENCIA';
export interface FilaComprobante {
  Numero:string; Monto:number; Metodo:MetodoPago; FechaUTC:Date;
  ReservaID:number; Asiento:number; SalidaUTC:Date; Origen:string; Destino:string; Pasajero:string;
}
export class ComprobanteFactory {
  static crear(fila:FilaComprobante) {
    const concepto = fila.Metodo==='EFECTIVO' ? 'Cobro en efectivo' : 'Transferencia registrada';
    return {...fila, Moneda:'PEN', Tipo:'CONSTANCIA_INTERNA', Concepto:concepto};
  }
}
