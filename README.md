# BusTicket � Sistema de taquilla
API acad�mica para consultar rutas, seleccionar asientos, registrar pasajeros, reservar, vender y consultar comprobantes internos. Cada taquilla autenticada administra sus propios pasajeros y reservas. Los pagos registran una operaci�n de demostraci�n; el proyecto no procesa dinero ni emite comprobantes tributarios.

## Inicio en Windows con Docker Desktop
Requisitos: Docker Desktop en modo contenedores Linux (x86-64), Docker Compose v2 y Node.js 22 o posterior. Reserve memoria suficiente para SQL Server y Keycloak (se recomiendan 6 GB para Docker). Extraiga ambas carpetas juntas. Desde PowerShell, dentro de `busticket-api`:

```powershell
node scripts/setup.cjs
docker compose up -d --build
docker compose ps -a
Invoke-RestMethod http://localhost:3000/api/salud
Invoke-RestMethod http://localhost:3000/api/viajes
```

El primer inicio descarga las im�genes y requiere internet. La salida correcta de salud contiene estado disponible, sql ok y redis ok. El servicio migrar termina con c�digo 0. Si algo falla, consulte `docker compose logs migrar api identidad`. Para pausar el proyecto use `docker compose down`; los datos quedan en vol�menes. Las credenciales generadas est�n solo en su archivo .env. Conserve ese archivo para volver a utilizar los mismos vol�menes. Los puertos p�blicos locales son 3000 y 8090. El contenedor SQL y Redis se comunican dentro de la red de Compose.

## Demostrar la venta
Abra request.http con la extensi�n REST Client de VS Code. Cargue DEMO_CLIENT_SECRET seg�n las instrucciones del archivo. Ejecute estado, rutas, viajes y asientos. Pida un token a Keycloak, registre un pasajero ficticio y cree una reserva. Conserve la respuesta de esa reserva. Registre su pago y consulte el comprobante. Para repetir use otro asiento libre. Para comparar horarios, utilice dos viajes del mismo bus. La fecha del filtro se interpreta en Per� y SalidaUTC indica la hora UTC.

## Pruebas autom�ticas
Desde esta carpeta con los servicios disponibles:

```powershell
npm install --no-package-lock
npm run build
npm test
node --env-file=.env --test tests/integration.test.cjs
```

La prueba integrada obtiene un token real de Keycloak y crea datos de prueba. Espera HTTP 201 y 409 al competir dos solicitudes, valida el reintento, la segunda salida, la cancelaci�n y un comprobante �nico al repetir un pago. Necesita dos viajes futuros y un asiento libre en ambos. Para renovar horarios en una base demo ya usada, agregue salidas futuras al cat�logo mediante SQL. Los datos iniciales se cargan una sola vez.

## Estructura
`src/catalogo.ts` consulta rutas, horarios y asientos. Redis conserva el cat�logo de rutas por 60 segundos. SQL resuelve la disponibilidad de plazas. `src/taquilla.ts` organiza el controlador, el servicio y el repositorio; `src/dtos.ts` valida solicitudes y `src/comprobante.ts` construye el documento interno seg�n el m�todo. `src/auth.ts` verifica emisor, audiencia, firma y rol. El cliente confidencial de demostraci�n representa una taquilla, con el flujo de credenciales de cliente. No introduzca credenciales de una persona.

## Integraci�n y despliegue
El flujo verifica compilaci�n, pruebas unitarias e integraci�n en cada pull request y en main. Obtiene el repo p�blico busticket-db del mismo propietario. Publique primero el repo de datos con sus scripts en la rama predeterminada. Tras superar las pruebas en main se publica una imagen versionada en GHCR. Para activar el despliegue, configure un servicio que consuma la imagen `ghcr.io/<propietario>/busticket-api:main`, su conexi�n a SQL/Redis/OIDC y las variables de entorno del Compose. Registre la URL de despliegue como secreto DEPLOY_HOOK del entorno demostracion y habilite la variable de repositorio DESPLIEGUE_ACTIVO=si. El servicio receptor debe actualizar la imagen al recibir POST. Los costos y el alojamiento dependen del destino elegido. La configuraci�n local usa HTTP y certificados SQL de demostraci�n en un entorno ligado a localhost.
