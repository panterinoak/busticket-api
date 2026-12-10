import {Global, Inject, Injectable, Module, OnApplicationShutdown} from '@nestjs/common';
import sql from 'mssql';
import {createClient} from 'redis';
export const DB = Symbol('SQL Server');
export const CACHE = Symbol('Redis');
export type Cache = ReturnType<typeof createClient>;
export function required(key: string): string {
  const value = process.env[key];
  if (!value) throw new Error('Falta la variable ' + key);
  return value;
}
@Injectable()
class Shutdown implements OnApplicationShutdown {
  constructor(@Inject(DB) private db: sql.ConnectionPool, @Inject(CACHE) private cache: Cache) {}
  async onApplicationShutdown() { await Promise.allSettled([this.cache.quit(), this.db.close()]); }
}
@Global()
@Module({providers:[
  {provide:DB,useFactory:()=>new sql.ConnectionPool({
    server:required('SQL_HOST'),port:Number(process.env.SQL_PORT || 1433),
    database:required('SQL_DATABASE'),user:required('SQL_USER'),password:required('SQL_PASSWORD'),
    options:{encrypt:true,trustServerCertificate:process.env.SQL_TRUST_CERT==='true'}
  }).connect()},
  {provide:CACHE,useFactory:async()=>{
    const client=createClient({url:required('REDIS_URL'),disableOfflineQueue:true});
    client.on('error',()=>console.warn('Redis no disponible.'));
    await client.connect();
    return client;
  }},Shutdown
],exports:[DB,CACHE]})
export class InfraModule {}
