const {test}=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID,randomBytes}=require('node:crypto');
const base='http://localhost:'+(process.env.PORT || 3000)+'/api';
async function api(path,method='GET',data,token) {
  const headers={'Content-Type':'application/json'};
  if(token) headers.Authorization='Bearer '+token;
  const res=await fetch(base+path,{method,headers,body:data?JSON.stringify(data):undefined});
  return {status:res.status,body:await res.json()};
}
async function token() {
  const res=await fetch('http://localhost:8090/realms/busticket/protocol/openid-connect/token',{
    method:'POST',body:new URLSearchParams({grant_type:'client_credentials',client_id:'taquilla-demo',client_secret:process.env.DEMO_CLIENT_SECRET})
  });
  assert.equal(res.status,200,'Keycloak debe emitir un token');
  return (await res.json()).access_token;
}
test('ciclo de taquilla, concurrencia, cancelaci�n y reintento de pago',async()=>{
  assert.equal((await api('/salud')).status,200);
  assert.equal((await api('/pasajeros')).status,401);
  const jwt=await token();
  assert.equal((await api('/pasajeros','POST',{nombre:'A',documento:'x'},jwt)).status,400);
  const p=await api('/pasajeros','POST',{nombre:'Pasajera de prueba',documento:randomBytes(7).toString('hex').toUpperCase()},jwt);
  assert.equal(p.status,201);
  const viajes=(await api('/viajes?origen=Lima&destino=Ica')).body;
  assert.ok(viajes.length>=2,'Se requieren dos salidas futuras de demostraci�n');
  const [primero,segundo]=viajes;
  const libres=(await api('/viajes/'+primero.ViajeID+'/asientos')).body.filter(a=>a.Disponible);
  const otros=(await api('/viajes/'+segundo.ViajeID+'/asientos')).body.filter(a=>a.Disponible);
  const asiento=libres.find(a=>otros.some(b=>b.AsientoID===a.AsientoID));
  assert.ok(asiento,'Se requiere un asiento disponible en dos salidas');
  const d={viajeId:primero.ViajeID,asientoId:asiento.AsientoID,pasajeroId:p.body.PasajeroID,solicitud:randomUUID()};
  const intentos=[d,{...d,solicitud:randomUUID()}];
  const respuestas=await Promise.all(intentos.map(item=>api('/reservas','POST',item,jwt)));
  assert.deepEqual(respuestas.map(r=>r.status).sort(),[201,409]);
  const ganador=respuestas.findIndex(r=>r.status===201);
  const id=respuestas[ganador].body.ReservaID;
  const repetida=await api('/reservas','POST',intentos[ganador],jwt);
  assert.equal(repetida.body.ReservaID,id);
  const otra=await api('/reservas','POST',{...d,viajeId:segundo.ViajeID,solicitud:randomUUID()},jwt);
  assert.equal(otra.status,201);
  const path='/reservas/'+otra.body.ReservaID;
  assert.equal((await api(path+'/cancelacion','PATCH',{},jwt)).body.Estado,'CANCELADA');
  assert.equal((await api(path+'/pagos','POST',{metodo:'EFECTIVO'},jwt)).status,409);
  const pagos=await Promise.all([1,2].map(()=>api('/reservas/'+id+'/pagos','POST',{metodo:'EFECTIVO'},jwt)));
  assert.ok(pagos.every(r=>r.status===201));
  assert.equal(pagos[0].body.Numero,pagos[1].body.Numero);
  const c=await api('/reservas/'+id+'/comprobante','GET',undefined,jwt);
  assert.equal(c.status,200);
  assert.equal(c.body.Numero,pagos[0].body.Numero);
  assert.equal(c.body.Monto,primero.Tarifa);
  assert.equal((await api('/reservas/'+id+'/cancelacion','PATCH',{},jwt)).status,409);
});
