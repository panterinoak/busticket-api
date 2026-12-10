require('dotenv').config();
const sql = require('mssql');
const fs = require('node:fs/promises');
const path = require('node:path');
const dir = process.env.DB_SQL_DIR || path.resolve('../busticket-db/sql');
async function migrate() {
  const pool = await new sql.ConnectionPool({
    server:process.env.SQL_HOST || 'localhost', port:Number(process.env.SQL_PORT || 1433),
    user:'sa', password:process.env.MSSQL_SA_PASSWORD, database:'master',
    options:{encrypt:true,trustServerCertificate:process.env.SQL_TRUST_CERT === 'true'}
  }).connect();
  try {
    await pool.request().batch("IF DB_ID('BusTicket') IS NULL CREATE DATABASE BusTicket");
    const tx = pool.transaction();
    await tx.begin();
    try {
      const query = () => new sql.Request(tx);
      await query().batch("USE BusTicket; DECLARE @rc int; EXEC @rc=sys.sp_getapplock @Resource='BusTicketMigration',@LockMode='Exclusive',@LockOwner='Transaction',@LockTimeout=30000; IF @rc<0 THROW 51000,'No se pudo bloquear la migraci�n.',1;");
      await query().batch("USE BusTicket; IF OBJECT_ID('dbo.Migracion') IS NULL CREATE TABLE dbo.Migracion(Archivo varchar(100) PRIMARY KEY)");
      for (const file of (await fs.readdir(dir)).filter(f=>/^\d+.*\.sql$/.test(f)).sort()) {
        const seen = await query().input('file',sql.VarChar(100),file).query('SELECT 1 FROM BusTicket.dbo.Migracion WHERE Archivo=@file');
        if (seen.recordset.length) continue;
        const body = await fs.readFile(path.join(dir,file),'utf8');
        for (const batch of body.split(/^\s*GO\s*$/gmi).filter(s=>s.trim())) {
          // sp_executesql preserves the database context and the required first-statement rule for procedures.
          await query().input('statement',sql.NVarChar(sql.MAX),batch).query('EXEC BusTicket.sys.sp_executesql @statement');
        }
        await query().input('file',sql.VarChar(100),file).query('INSERT BusTicket.dbo.Migracion VALUES (@file)');
      }
      const login = await query().input('pw',sql.NVarChar(128),process.env.SQL_PASSWORD).query(`
        IF SUSER_ID('busticket_app') IS NULL BEGIN
          DECLARE @ddl nvarchar(500)=N'CREATE LOGIN busticket_app WITH PASSWORD='+QUOTENAME(@pw,''''); EXEC(@ddl);
        END;
        USE BusTicket;
        IF USER_ID('busticket_app') IS NULL CREATE USER busticket_app FOR LOGIN busticket_app;
        GRANT SELECT ON SCHEMA::dbo TO busticket_app;
        GRANT INSERT, UPDATE ON dbo.Pasajero TO busticket_app;
        GRANT UPDATE ON dbo.Reserva (Estado) TO busticket_app;
        GRANT EXECUTE ON dbo.sp_RegistrarReserva TO busticket_app;
        GRANT EXECUTE ON dbo.sp_RegistrarPago TO busticket_app;
      `);
      await tx.commit();
    } catch (e) { try { await tx.rollback(); } catch {} throw e; }
  } finally { await pool.close(); }
}
migrate().then(()=>console.log('Base de datos preparada.')).catch(e=>{console.error(e.message);process.exitCode=1;});
