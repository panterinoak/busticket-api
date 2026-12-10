const {test}=require('node:test');
const assert=require('node:assert/strict');
const {ComprobanteFactory}=require('../dist/comprobante');
const base={Numero:'BT-1',Monto:45,ReservaID:1,Asiento:12,Origen:'Lima',Destino:'Ica',Pasajero:'Ana'};
for(const [metodo,concepto] of [['EFECTIVO','Cobro en efectivo'],['TRANSFERENCIA','Transferencia registrada']]) {
  test('constancia para '+metodo,()=>{
    const recibo=ComprobanteFactory.crear({...base,Metodo:metodo});
    assert.equal(recibo.Concepto,concepto);
    assert.equal(recibo.Numero,'BT-1');
    assert.equal(recibo.Monto,45);
    assert.equal(recibo.Moneda,'PEN');
    assert.equal(recibo.Tipo,'CONSTANCIA_INTERNA');
  });
}
