# ConectaComunidad – Backend

API REST del MVP de **ConectaComunidad**, una plataforma para publicar paquetes turísticos, administrar salidas y gestionar reservas, anticipos y liquidaciones de empresas turísticas.

Este repositorio contiene el **backend** desarrollado con Node.js, Express, TypeScript y PostgreSQL. No incluye el frontend web.

## 1. Tecnologías

- Node.js 20 LTS o superior.
- npm.
- TypeScript.
- Express 4.
- PostgreSQL 13 o superior.
- `pg` para la conexión con PostgreSQL.
- JWT para autenticación.
- bcrypt para el hash de contraseñas.
- Zod para validar datos de entrada.
- Multer para cargar imágenes y comprobantes.

## 2. Requisitos previos

Antes de ejecutar el proyecto, instala y verifica:

1. **Node.js y npm**. Comprueba las versiones:

   ```bash
   node --version
   npm --version
   ```

2. **PostgreSQL**. El servidor debe estar iniciado y debes conocer el usuario y la contraseña de conexión. Comprueba que puedes conectarte con `psql` o pgAdmin.

3. **Git** (opcional), si vas a clonar el repositorio.

## 3. Descargar el proyecto e instalar dependencias

Clona el repositorio o descarga y descomprime el ZIP. Abre una terminal en la carpeta raíz del backend, donde se encuentran `package.json` y `package-lock.json`.

Instala las dependencias:

```bash
npm ci
```

Si `npm ci` no funciona porque modificaste las dependencias y el archivo de bloqueo quedó desactualizado, puedes ejecutar `npm install`.

## 4. Crear la base de datos

Primero crea una base de datos vacía en PostgreSQL. El script de migración crea las tablas dentro de la base indicada, pero **no crea la propia base de datos**.

Con `psql`, ejecuta:

```bash
psql -U postgres -c "CREATE DATABASE conectacomunidad;"
```

Si utilizas pgAdmin:

1. Conéctate a tu servidor PostgreSQL.
2. Haz clic derecho en **Databases** → **Create** → **Database**.
3. Escribe `conectacomunidad` como nombre.
4. Guarda los cambios.

Si ya existe una base con ese nombre, no la crees nuevamente. Puedes utilizar otro nombre, pero tendrás que indicarlo en `DB_NAME` en el archivo `.env`.

## 5. Configurar las variables de entorno

En la raíz del proyecto, crea un archivo `.env` copiando el ejemplo:

En Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

En Linux o macOS:

```bash
cp .env.example .env
```

Abre `.env` y configura, como mínimo, los datos de conexión a PostgreSQL y el secreto JWT:

```env
NODE_ENV=development
PORT=3000

DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=TU_PASSWORD_DE_POSTGRES
DB_NAME=conectacomunidad

JWT_SECRET=escribe_aqui_un_secreto_largo_y_diferente
JWT_EXPIRES_IN=8h

UPLOAD_DIR=uploads
MAX_FILE_SIZE_MB=5

ANTICIPO_PORCENTAJE=0.50
PENALIZACION_CANCELACION=0.50
DIAS_LIMITE_CANCELACION=7

SEED_ADMIN_EMAIL=admin@conectacomunidad.bo
SEED_ADMIN_PASSWORD=CambiaEstaClave123!
SEED_ADMIN_NOMBRES=Super
SEED_ADMIN_APELLIDOS=Admin
```

Notas:

- `DB_PASSWORD` debe coincidir con la contraseña del usuario PostgreSQL indicado en `DB_USER`.
- `JWT_SECRET` debe ser un valor propio y suficientemente largo. No publiques tu archivo `.env` ni compartas el secreto.
- `SEED_ADMIN_EMAIL` y `SEED_ADMIN_PASSWORD` definen las credenciales del superadministrador inicial. Cambia la contraseña de ejemplo antes de ejecutar el seed.
- El anticipo y la penalización se expresan como decimales: `0.50` equivale al 50 %. La comisión de la plataforma se mantiene en el 10 % según las reglas actuales del MVP.
- `UPLOAD_DIR=uploads` indica dónde se guardarán los archivos cargados. Las carpetas necesarias se crean automáticamente al subir el primer archivo.

El archivo `.env` está excluido del repositorio mediante `.gitignore`; cada persona debe crear el suyo.

## 6. Crear las tablas y aplicar migraciones

Con PostgreSQL iniciado, ejecuta desde la raíz del proyecto:

```bash
npm run migrate
```

Este comando:

1. Crea la tabla de control `migrations` si todavía no existe.
2. Ejecuta `database/schema.sql` para crear la estructura inicial.
3. Aplica, en orden, los archivos `.sql` de `database/migrations/` que todavía no se hayan ejecutado.

Las migraciones aplicadas quedan registradas para evitar que se ejecuten nuevamente. Si ocurre un error, revisa el mensaje de PostgreSQL y confirma que la base de datos existe y que el usuario configurado tiene permisos para crear tablas, índices y restricciones.

## 7. Cargar los datos iniciales

Después de crear la estructura, ejecuta:

```bash
npm run seed
```

El seed inserta los datos iniciales necesarios para comenzar a probar el sistema:

- Roles `superadmin`, `empresa` y `viajero`.
- Departamento de La Paz y municipios piloto: La Paz, Sorata, Coroico, Chulumani y Valle de Zongo.
- Cuenta de superadministrador, utilizando las credenciales definidas en `.env`.
- Actividades y servicios de ejemplo.
- Contactos iniciales de soporte.

El proceso puede ejecutarse más de una vez: utiliza inserciones idempotentes para los catálogos y asegura la cuenta de superadministrador configurada. Al ejecutarlo, la contraseña del superadministrador se sincroniza con `SEED_ADMIN_PASSWORD`.

**Credenciales iniciales:** utiliza el correo y la contraseña que configuraste en `SEED_ADMIN_EMAIL` y `SEED_ADMIN_PASSWORD`.

El seed normal no crea cuentas ni paquetes demostrativos. Si necesitas datos de prueba para revisar los paneles, ejecuta opcionalmente:

```bash
npm run seed:demo
```

Este comando crea una empresa, una cuenta de empresa, un viajero y paquetes/salidas de demostración. Sus credenciales de prueba están definidas en `scripts/seed-demo.ts`; utilízalas solo en entornos locales de desarrollo.

## 8. Ejecutar el servidor

### Modo desarrollo

```bash
npm run dev
```

El servidor se ejecutará en:

- API: `http://localhost:3000/api/v1`
- Health check: `http://localhost:3000/health`

El puerto puede cambiarse mediante la variable `PORT` del archivo `.env`.

### Comprobar que funciona

Abre esta dirección en el navegador:

```text
http://localhost:3000/health
```

La respuesta esperada es similar a:

```json
{
  "ok": true,
  "version": "1.0.0"
}
```

También puedes probarla desde PowerShell:

```powershell
Invoke-RestMethod http://localhost:3000/health
```

Para detener el servidor, utiliza `Ctrl + C` en la terminal.

### Compilar y ejecutar

Para generar la versión compilada:

```bash
npm run build
```

Luego ejecuta:

```bash
npm start
```

El comando `npm start` utiliza los archivos JavaScript generados en `dist/`.

## 9. Estructura del proyecto

```text
conectacomunidad-backend/
├── database/
│   ├── migrations/       # Migraciones SQL incrementales
│   ├── schema.sql        # Estructura inicial de la base de datos
│   └── seed.sql          # Datos iniciales
├── scripts/
│   ├── migrate.ts        # Ejecución de esquema y migraciones
│   └── seed.ts           # Carga de datos iniciales
├── src/
│   ├── config/           # Configuración y conexión a PostgreSQL
│   ├── middlewares/      # Autenticación, roles, carga de archivos y errores
│   ├── modules/          # Módulos funcionales de la API
│   ├── types/            # Tipos adicionales de Express
│   ├── utils/            # Utilidades compartidas
│   ├── app.ts            # Configuración de Express y rutas
│   └── server.ts         # Inicio y cierre del servidor
├── uploads/
│   ├── paquetes/         # Imágenes de paquetes
│   └── comprobantes/     # Comprobantes de pago y reembolso
├── .env.example          # Plantilla de variables de entorno
├── package.json
└── tsconfig.json
```

## 10. Rutas principales de la API

Todas las rutas están bajo el prefijo `/api/v1`.

| Módulo | Prefijo | Funcionalidad general |
|---|---|---|
| Autenticación | `/auth` | Registro, inicio de sesión y usuario autenticado |
| Usuarios | `/usuarios` | Administración de usuarios |
| Empresas | `/empresas` | Registro y administración de empresas turísticas |
| Ubicaciones | `/ubicaciones` | Departamentos y municipios |
| Paquetes | `/paquetes` | Catálogo, detalle, creación, edición y aprobación |
| Imágenes | `/imagenes` | Imágenes asociadas a paquetes |
| Actividades | `/actividades` | Catálogo de actividades |
| Servicios | `/servicios` | Catálogo de servicios incluidos o no incluidos |
| Salidas | `/salidas` | Fechas, horarios, capacidad y precio de salidas |
| Horarios | `/horarios` | Horarios de actividades por salida |
| Reservas | `/reservas` | Creación, consulta y cancelación de reservas |
| Participantes | `/participantes` | Consulta y edición de datos de participantes |
| Pagos | `/pagos` | Registro y revisión de anticipos y reembolsos |
| Liquidaciones | `/liquidaciones` | Liquidaciones de empresas |
| Observaciones | `/observaciones` | Calificaciones y comentarios |
| Soporte | `/soporte` | Contactos de soporte |

Las rutas que requieren autenticación esperan un token JWT. En las solicitudes protegidas, envía el encabezado:

```http
Authorization: Bearer TU_TOKEN
```

Los permisos dependen del rol del usuario (`superadmin`, `empresa` o `viajero`). Para conocer los campos y parámetros exactos de cada operación, revisa los archivos `*.routes.ts`, `*.schemas.ts` y `*.controller.ts` del módulo correspondiente. Actualmente este repositorio no incluye una especificación Swagger/OpenAPI.

## 11. Archivos cargados

Las imágenes de paquetes y los comprobantes se guardan en el directorio definido por `UPLOAD_DIR`, separados en:

- `paquetes/`
- `comprobantes/`

La API expone los archivos estáticos mediante la ruta `/uploads`. Por ejemplo, un archivo guardado en `uploads/paquetes/` se sirve desde `http://localhost:3000/uploads/paquetes/NOMBRE_ARCHIVO`.

No elimines el directorio `uploads` si deseas conservar los archivos cargados. Las rutas relativas de esos archivos se almacenan en PostgreSQL.

## 12. Problemas frecuentes

**Error de conexión a PostgreSQL**

- Verifica que el servicio de PostgreSQL esté iniciado.
- Comprueba `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD` y `DB_NAME` en `.env`.
- Confirma que la base de datos ya fue creada.

**Error al ejecutar `npm run migrate`**

- Comprueba que estás ejecutando el comando desde la raíz del backend.
- Verifica que el usuario de PostgreSQL tenga permisos para modificar el esquema.
- Revisa si el error corresponde a una migración anterior o a una estructura creada manualmente.

**Error al iniciar por `JWT_SECRET`**

- Define `JWT_SECRET` en `.env`.
- En desarrollo se muestra una advertencia si se utiliza el secreto de ejemplo. En producción se exige un secreto propio de al menos 32 caracteres.

**El puerto 3000 está ocupado**

- Cambia `PORT` en `.env`, por ejemplo a `3001`, y reinicia el servidor.

**No aparecen imágenes o comprobantes**

- Comprueba que el directorio `uploads` exista y que el proceso tenga permisos de escritura.
- Verifica que la URL utilice el prefijo `/uploads`.

## 13. Comandos disponibles

| Comando | Descripción |
|---|---|
| `npm ci` | Instala las dependencias según `package-lock.json` |
| `npm run dev` | Inicia el servidor en modo desarrollo |
| `npm run migrate` | Crea el esquema y aplica migraciones pendientes |
| `npm run seed` | Carga o asegura los datos iniciales |\n| `npm run seed:demo` | Carga datos demostrativos opcionales |
| `npm run build` | Compila TypeScript en `dist/` |
| `npm start` | Inicia el servidor compilado |

## 14. Estado del proyecto

Este backend corresponde a una versión de desarrollo del MVP. Antes de utilizarlo con reservas o pagos reales, se deben completar las pruebas funcionales de los flujos principales y verificar la integración con el frontend. No se debe utilizar con credenciales de ejemplo ni exponerlo públicamente sin una revisión adicional.

## 15. Reglas finales para crear paquetes, salidas e itinerarios

### Actividades y servicios

Al crear o editar un paquete, cada actividad puede enviarse de una de estas dos formas:

- Existente: `{ "id_actividad": 3, "descripcion": "Recorrido guiado", "orden": 1 }`
- Nueva o reutilizable: `{ "nombre": "Senderismo", "descripcion": "Caminata por senderos", "orden": 1 }`

Los servicios siguen el mismo criterio:

- Existente: `{ "id_servicio": 2, "incluido": true, "detalle": "Traslado ida y vuelta" }`
- Nuevo o reutilizable: `{ "nombre": "Transporte", "descripcion": "Traslado terrestre", "incluido": true, "detalle": "Ida y vuelta" }`

La API normaliza los nombres (espacios exteriores y mayúsculas/minúsculas). Si el nombre ya existe, reutiliza su identificador; si no existe, lo crea. La creación del catálogo y la relación con el paquete se realizan dentro de la misma transacción. No se crean dos registros por diferencias como `Senderismo`, `senderismo` o ` SENDERISMO `.

### Dirección de origen

`POST /paquetes` ahora requiere `direccion_origen` (texto de hasta 255 caracteres), además de `id_departamento_origen` y, opcionalmente, `id_municipio_origen`. El destino conserva sus campos de departamento y municipio. La API valida que cada municipio pertenezca al departamento seleccionado.

Ejemplo de campos:

```json
{
  "id_departamento_origen": 1,
  "id_municipio_origen": 1,
  "direccion_origen": "Terminal de Buses de La Paz"
}
```

### Salidas con horarios de actividades

`POST /salidas` permite enviar `horarios` junto con los datos de la salida. Cada horario debe referenciar un `id_paquete_actividad` que pertenezca al paquete de esa salida:

```json
{
  "id_paquete": 12,
  "fecha_salida": "2027-02-15",
  "fecha_retorno": "2027-02-15",
  "hora_salida": "07:00",
  "hora_retorno": "19:00",
  "capacidad_maxima": 15,
  "precio": 250,
  "horarios": [
    {
      "id_paquete_actividad": 31,
      "hora_inicio": "08:00",
      "hora_fin": "10:00",
      "observaciones": "Punto de encuentro en la plaza"
    },
    {
      "id_paquete_actividad": 32,
      "hora_inicio": "10:30",
      "hora_fin": "12:00"
    }
  ]
}
```

La salida y sus horarios se guardan en una sola transacción: si falla una actividad o un horario, no queda creada una salida incompleta. Se rechazan actividades ajenas al paquete, actividades repetidas y rangos horarios que se solapen. Los horarios siguen vinculados a una salida concreta; otra salida puede tener horas distintas. También se pueden consultar, modificar y eliminar mediante `/horarios`.

### Imágenes

No existe un máximo total de imágenes por paquete. La API acepta hasta 20 archivos por solicitud `POST /imagenes/paquete/:idPaquete`; para subir más, el frontend debe enviar varias solicitudes por lotes. Se mantiene el límite individual de tamaño definido por `MAX_FILE_SIZE_MB` y los formatos JPG, PNG y WebP. Las imágenes se pueden agregar durante el mismo flujo de creación del paquete, una vez que la API devuelve su `id_paquete`.

## 16. Instalación limpia en otra máquina

Para una instalación nueva:

1. Instalar Node.js 20 LTS o superior y PostgreSQL 13 o superior.
2. Descomprimir el proyecto e ingresar a la carpeta que contiene `package.json`.
3. Ejecutar `npm ci`.
4. Crear una base de datos vacía en PostgreSQL.
5. Copiar `.env.example` como `.env` y completar las credenciales locales.
6. Ejecutar `npm run migrate`.
7. Ejecutar `npm run seed`.
8. Ejecutar `npm run build`.
9. Iniciar con `npm start`.

No se debe copiar el `node_modules` de otra computadora. Cada instalación debe ejecutar `npm ci` en su propio sistema. Mantén `.env` y `uploads/` fuera de repositorios públicos y realiza copias de seguridad de la base de datos y los archivos cargados.

Para una base existente, realiza primero una copia de seguridad y luego ejecuta `npm run migrate`. La migración `004_catalogos_direccion_origen.sql` asigna `Por definir` a la dirección de origen de los paquetes antiguos para que puedan seguir leyéndose; la empresa debe reemplazar ese valor por la dirección real.
