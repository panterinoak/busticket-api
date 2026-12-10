const {test} = require('node:test');
const assert = require('node:assert/strict');
const {limitesDiaPeru} = require('../dist/domain.js');
test('la fecha peruana empieza a las 05 UTC',()=>{
  const [inicio,fin]=limitesDiaPeru('2026-12-31');
  assert.equal(inicio.toISOString(),'2026-12-31T05:00:00.000Z');
  assert.equal(fin.toISOString(),'2027-01-01T05:00:00.000Z');
});
test('admite el d�a adicional de un a�o bisiesto',()=>assert.ok(limitesDiaPeru('2028-02-29')));
for(const fecha of ['2026-02-29','2026-04-31','2026-00-10','10/12/2026']) {
  test('rechaza '+fecha,()=>assert.equal(limitesDiaPeru(fecha),undefined));
}
