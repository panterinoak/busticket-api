import 'reflect-metadata';
import 'dotenv/config';
import {ArgumentsHost, Catch, Controller, ExceptionFilter, Get, HttpException, Inject, Module, ValidationPipe} from '@nestjs/common';
import {NestFactory} from '@nestjs/core';
import type {Request,Response,NextFunction} from 'express';
import sql from 'mssql';
import {CACHE,Cache,DB,InfraModule} from './infra';
import {CatalogoModule} from './catalogo';
import {TaquillaModule} from './taquilla';
@Controller()
class SaludController {
  constructor(@Inject(DB) private db:sql.ConnectionPool,@Inject(CACHE) private cache:Cache) {}
  @Get('salud') async salud() {
    await Promise.all([this.db.request().query('SELECT 1'),this.cache.ping()]);
    return {estado:'disponible',sql:'ok',redis:'ok'};
  }
}
@Catch()
class ErrorFilter implements ExceptionFilter {
  catch(err:unknown,host:ArgumentsHost) {
    const res=host.switchToHttp().getResponse<Response>();
    if(err instanceof HttpException) { res.status(err.getStatus()).json(err.getResponse()); return; }
    const e=err as {number?:number;message?:string};
    if(e?.number===51004 || e?.number===51009) {
      res.status(e.number===51004?404:409).json({message:e.message}); return;
    }
    if(e?.number===2627 || e?.number===2601) { res.status(409).json({message:'Registro duplicado.'}); return; }
    console.error('Fallo en la operaci�n', e?.number ?? 'sin c�digo');
    res.status(500).json({message:'No se pudo completar la operaci�n.'});
  }
}
@Module({imports:[InfraModule,CatalogoModule,TaquillaModule],controllers:[SaludController]})
class AppModule {}
async function main() {
  const app=await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  app.use((req:Request,res:Response,next:NextFunction)=>{
    const start=Date.now();
    res.once('finish',()=>console.info(req.method,req.path,res.statusCode,Date.now()-start+'ms'));
    next();
  });
  app.useGlobalPipes(new ValidationPipe({whitelist:true,forbidNonWhitelisted:true,transform:true}));
  app.useGlobalFilters(new ErrorFilter());
  app.enableShutdownHooks();
  await app.listen(Number(process.env.PORT || 3000),'0.0.0.0');
}
main().catch(()=>{console.error('No se pudo iniciar BusTicket. Revise las conexiones y el entorno.');process.exit(1);});
