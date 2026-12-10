import {BadRequestException,Controller,Get,Inject,Injectable,Module,NotFoundException,Param,ParseIntPipe,Query} from '@nestjs/common';
import sql from 'mssql';
import {CACHE,Cache,DB} from './infra';
import {BusquedaDto} from './dtos';
import {claveRutas,limitesDiaPeru} from './domain';
@Injectable()
class CatalogoRepository {
  constructor(@Inject(DB) private db:sql.ConnectionPool) {}
  async rutas() {
    return (await this.db.request().query('SELECT RutaID,Origen,Destino FROM dbo.Ruta ORDER BY Origen,Destino')).recordset;
  }
  async viajes(q:BusquedaDto) {
    const rango=q.fecha ? limitesDiaPeru(q.fecha) : undefined;
    if(q.fecha && !rango) throw new BadRequestException('Fecha inexistente.');
    const result=await this.db.request().input('origen',sql.NVarChar(70),q.origen ?? null)
      .input('destino',sql.NVarChar(70),q.destino ?? null).input('inicio',sql.DateTime2,rango?.[0] ?? null)
      .input('fin',sql.DateTime2,rango?.[1] ?? null).query(`
        SELECT v.ViajeID,v.BusID,r.Origen,r.Destino,v.SalidaUTC,v.Tarifa FROM dbo.Viaje v
        JOIN dbo.Ruta r ON v.RutaID=r.RutaID WHERE v.SalidaUTC>SYSUTCDATETIME()
        AND (@origen IS NULL OR r.Origen=@origen) AND (@destino IS NULL OR r.Destino=@destino)
        AND (@inicio IS NULL OR (v.SalidaUTC>=@inicio AND v.SalidaUTC<@fin))
        ORDER BY v.SalidaUTC,v.ViajeID`);
    return result.recordset;
  }
  async asientos(id:number) {
    const result=await this.db.request().input('id',sql.Int,id).query(`
      IF NOT EXISTS(SELECT 1 FROM dbo.Viaje WHERE ViajeID=@id) THROW 51004,'Viaje inexistente.',1;
      SELECT a.AsientoID,a.Numero,CAST(CASE WHEN r.ReservaID IS NULL AND v.SalidaUTC>SYSUTCDATETIME() THEN 1 ELSE 0 END AS bit) AS Disponible
      FROM dbo.Viaje v JOIN dbo.Asiento a ON v.BusID=a.BusID
      LEFT JOIN dbo.Reserva r ON r.ViajeID=v.ViajeID AND r.AsientoID=a.AsientoID AND r.Estado<>'CANCELADA'
      WHERE v.ViajeID=@id ORDER BY a.Numero`);
    return result.recordset;
  }
}
@Injectable()
class CatalogoService {
  constructor(private repo:CatalogoRepository,@Inject(CACHE) private cache:Cache) {}
  async rutas() {
    try { const hit=await this.cache.get(claveRutas()); if(hit) return JSON.parse(hit); } catch {}
    const rutas=await this.repo.rutas();
    try { await this.cache.setEx(claveRutas(),60,JSON.stringify(rutas)); } catch {}
    return rutas;
  }
  viajes(q:BusquedaDto) { return this.repo.viajes(q); }
  asientos(id:number) { return this.repo.asientos(id); }
}
@Controller()
class CatalogoController {
  constructor(private service:CatalogoService) {}
  @Get('rutas') rutas() { return this.service.rutas(); }
  @Get('viajes') viajes(@Query() q:BusquedaDto) { return this.service.viajes(q); }
  @Get('viajes/:id/asientos') asientos(@Param('id',ParseIntPipe) id:number) { return this.service.asientos(id); }
}
@Module({controllers:[CatalogoController],providers:[CatalogoService,CatalogoRepository]})
export class CatalogoModule {}
