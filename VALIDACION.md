# Validación de entrega — 19 de noviembre de 2026

## Comprobaciones realizadas

- Compilación de todas las clases Java del backend con JDK 21 y las bibliotecas del proyecto: satisfactoria.
- Comprobación estática de los archivos TypeScript de la aplicación: satisfactoria con TypeScript 5.8.3 y declaraciones de tipos Angular de validación.
- El listado de médicos admite consulta global sin `facilityCode` y devuelve el conteo y la fecha del siguiente horario disponible.
- La reserva del paciente excluye turnos bloqueados individualmente y turnos dentro de rangos de bloqueo administrativo.
- La reserva y la creación/reactivación de bloqueos sincronizan el acceso a la fila del médico para reducir condiciones de carrera.
- La Agenda general incorpora filtros por fecha, estado, médico, especialidad y sede, con paginación de 50 citas.
- Los horarios administrativos devuelven médico, especialidad, paciente, estado y motivo del bloqueo.
- Los bloqueos por rango se pueden crear sin turnos existentes, listar, desactivar y reactivar. La reactivación se rechaza si ya existe una cita dentro del rango.
- Se añadió la migración Flyway V3 para los motivos de bloqueo individual y la tabla de bloqueos por rango.
- Se añadieron pruebas de humo para filtro global de médicos, agenda administrativa, bloqueo por rango y reactivación.

## Pendiente de comprobación integral

- No se dispone de una instancia PostgreSQL en este entorno, por lo que no se pudo ejecutar Flyway V3 ni las pruebas de humo contra una base real.
- No se pudo ejecutar `npm ci` ni `ng build` con Angular CLI porque no están instaladas las dependencias locales y el registro npm no está disponible en este entorno. El TypeScript de los componentes sí pasó la comprobación estática.
- El usuario debe probar en Windows el arranque con PostgreSQL y confirmar que el navegador carga la agenda y aplica los bloqueos.

## Instrucciones de actualización

- Mantener la base PostgreSQL existente. No eliminar ni recrear `essalud_citas`.
- Reemplazar la carpeta del proyecto por la contenida en el ZIP.
- Iniciar el backend; Flyway aplica V3 automáticamente. Esperar `Started Application`.
- Iniciar el frontend y recargar con Ctrl+F5.

## Alcance

Prototipo académico. Médicos, sedes, citas y horarios son datos de demostración; no hay conexión con servicios oficiales de EsSalud.

## Validaciones de identidad, formularios y agenda — 19 de noviembre de 2026

### Reglas implementadas

- Solicitud de acceso de asegurados: nombre, DNI obligatorio de ocho dígitos y correo válido; el formulario no solicita contraseña y no crea la cuenta. El administrador revisa y aprueba antes de generar la cuenta PACIENTE.
- Solicitud de acceso profesional: nombre, DNI, correo, especialidad y sede; el administrador revisa y aprueba antes de generar la cuenta MEDICO y su ficha profesional.
- Registro directo: bloqueado en frontend y backend; la ruta heredada `/registro` redirige al formulario de solicitud y `/api/auth/register` responde 403.
- Alta de médicos: se reutilizan las mismas reglas de nombre, DNI, correo y contraseña; se verifica que la sede y la especialidad existan y estén activas.
- Perfil: el correo se normaliza a minúsculas y no puede pertenecer a otra cuenta; el DNI no es editable.
- Especialidades: nombre de 2 a 100 caracteres y unicidad sin distinguir mayúsculas ni espacios externos.
- Base de datos: V4 agrega índices únicos sobre `lower(btrim(email))` y `lower(btrim(name))` para correos y especialidades. El DNI ya tenía restricción UNIQUE y CHECK de ocho dígitos desde V1.
- Horarios y bloqueos: el navegador limita fechas pasadas y el servidor verifica que el inicio sea futuro, que el final sea posterior y que no existan cruces o bloqueos incompatibles.
- Cobertura demo: se valida la coherencia entre estado y fecha de vencimiento.
- Agenda administrativa: se rechazan fechas, estados e identificadores de filtro inválidos.
- Errores: la API devuelve mensajes específicos para DNI, correo y especialidad duplicados, incluso cuando la colisión se produce por solicitudes simultáneas.

### Pruebas añadidas

`tests/smoke.py` incorpora escenarios para registro directo bloqueado, opciones públicas, solicitudes de asegurado/profesional, duplicados de DNI/correo, rechazo y aprobación administrativa, contraseña temporal, cambio obligatorio de contraseña, duplicados al crear médicos, especialidades repetidas, correo duplicado al editar perfil, normalización del correo, filtros inválidos, concurrencia de reservas y coherencia de cobertura.

### Migración

La nueva migración `V4__validaciones_unicas.sql` se ejecuta automáticamente con Flyway al iniciar el backend. No se debe borrar ni recrear la base de datos. Antes de crear los índices, V4 comprueba si existen duplicados históricos por correo o especialidad y detiene la migración con un mensaje claro en lugar de borrar o modificar cuentas duplicadas.

### Estado de comprobación

- Compilación Java con JDK 21 y las bibliotecas incluidas en el JAR de la entrega: satisfactoria; el JAR ejecutable se actualizó con las clases nuevas y la migración V4.
- La ejecución de V4 y de `tests/smoke.py` requiere que el usuario inicie PostgreSQL y el backend sobre una base de demostración. No se debe afirmar que esas pruebas de integración pasaron hasta ejecutarlas en ese entorno. En este entorno de preparación no hay un servidor PostgreSQL disponible.
- Los archivos TypeScript modificados pasaron una comprobación de sintaxis/transpilación con TypeScript 5.8.3. La compilación Angular completa no se ejecutó: `npm ci --offline` no pudo descargar `zone.js` porque el paquete no estaba en la caché; debe ejecutarse `npm ci` y `npm run build` en el equipo local con internet.


## Incidencia de migración V4 corregida

La primera entrega de V4 contenía un carácter `\\` antes del comentario SQL inicial. Se retiró del archivo de migración y del recurso incluido en `backend/citas.jar`. El registro del usuario muestra que PostgreSQL revirtió la ejecución y que el esquema seguía en versión 3; por ello, no se requiere recrear la base. La aplicación de V4 debe confirmarse al volver a iniciar el backend en el equipo del usuario.


## Solicitudes de acceso con aprobación administrativa — 01/12/2026

### Cambios incluidos en el código

- El alta directa de pacientes se deshabilitó en frontend y backend.
- `/registro` redirige a `/solicitar-credenciales`.
- Se incorporaron formularios públicos separados para asegurados y profesionales.
- Se incorporó persistencia de solicitudes y validación de DNI/correo contra usuarios y solicitudes pendientes.
- El panel administrativo incorpora la bandeja de solicitudes y acciones para aprobar o rechazar.
- La aprobación crea la cuenta y asigna una contraseña temporal cifrada con BCrypt.
- El primer inicio de sesión de una cuenta aprobada dirige al perfil y exige cambiar la contraseña.
- El endpoint autenticado `PATCH /api/me/password` verifica la contraseña actual y guarda el nuevo hash.
- Flyway V5 añade la tabla `access_requests` y `users.must_change_password`.
- Dockerfile de backend actualizado a compilación multi-etapa Maven para no depender de un JAR precompilado obsoleto.

### Pruebas pendientes de ejecutar en entorno integrado

La compilación Angular completa y las pruebas de integración deben ejecutarse en un entorno con acceso al registro npm, Maven y una base PostgreSQL de demostración. Antes de publicar, probar solicitud, aprobación, primer ingreso, cambio de contraseña y rechazo. No afirmar que el flujo fue validado en producción hasta completar esas pruebas.

No usar datos reales de asegurados: la plataforma sigue siendo un prototipo académico y no está conectada a los servicios oficiales de EsSalud.


### Comprobación estática de esta preparación

- Las clases Java del backend se compilaron con JDK 21 usando las bibliotecas incluidas en el JAR de la entrega; compilación satisfactoria.
- Se actualizó `backend/citas.jar` con las clases compiladas y los recursos de `src/main/resources`, incluida Flyway V5, para que el script local no arranque una versión anterior.
- Los archivos TypeScript modificados pasaron transpilación/sintaxis con TypeScript; la compilación completa de Angular y validación de templates requieren instalar las dependencias del proyecto con `npm ci`.
- `tests/smoke.py` pasó `py_compile` y la colección Postman pasó validación JSON.
- No se ejecutaron las pruebas HTTP ni la migración V5 contra PostgreSQL en este entorno. Ejecutarlas en una base de demostración antes de publicar los cambios en Render.


## Nuevas validaciones de solicitudes (V6)

1. Solicitud de asegurado: nombre de 2–100 caracteres, DNI de 8 dígitos, correo válido y sede activa obligatoria.
2. Solicitud profesional: mismas validaciones, además de especialidad activa y sede activa.
3. No se permite crear una cuenta de paciente mediante registro público directo.
4. No se aceptan solicitudes pendientes duplicadas por DNI o correo.
5. El estado se consulta con la combinación exacta de DNI y correo; la API no devuelve contraseñas.
6. Las cuentas aprobadas pueden iniciar sesión sin cambio forzoso de contraseña; el cambio voluntario permanece en Perfil.
7. Se agregan páginas de preguntas frecuentes, información del prototipo y asistente automático de orientación.
8. La migración Flyway V6 hace obligatoria la sede para todas las solicitudes y actualiza solicitudes antiguas sin sede usando una sede activa de referencia.


## Corrección V7 — aprobación administrativa y entrega segura de credenciales (01/12/2026)

### Cambios de backend y seguridad
- Se simplificó el rechazo de solicitudes: `POST /api/admin/access-requests/{id}/reject` ya no requiere cuerpo JSON, evitando fallos de deserialización al rechazar.
- La aprobación acepta un objeto JSON sencillo con `password` y valida la contraseña temporal antes de crear la cuenta.
- Las nuevas solicitudes PACIENTE y MEDICO requieren una contraseña privada de solicitud (8–64 caracteres). Se guarda únicamente su hash BCrypt.
- La contraseña temporal asignada por el administrador se guarda con BCrypt para autenticación y cifrada con AES-GCM mientras está pendiente de entrega.
- `POST /api/auth/requests/retrieve-credentials` valida DNI, correo y contraseña privada. Si todo coincide, devuelve la contraseña temporal una sola vez y borra el ciphertext y el hash de solicitud.
- `POST /api/auth/requests/status` no devuelve contraseñas; indica si la entrega está disponible o si ya se realizó.
- El primer inicio de sesión no obliga a cambiar la contraseña; el cambio desde Perfil sigue disponible voluntariamente.
- Se añadió `CredentialCrypto.java` y la migración Flyway V7.
- El script Windows conserva una clave JWT/cifrado local en `backend/.local-jwt-secret`, excluida de Git. No se debe borrar o cambiar mientras existan credenciales pendientes de entrega.

### Verificaciones realizadas en este entorno de preparación
- Compilación de todas las clases Java con JDK 21 y bibliotecas incluidas en el JAR: satisfactoria.
- El JAR ejecutable se actualizó con las clases V7, `application.yml` y la migración V7.
- Prueba unitaria de ida y vuelta AES-GCM: satisfactoria.
- Inicio del JAR hasta el intento de conexión a PostgreSQL: no se observaron errores de creación del componente de cifrado; la conexión se rechazó únicamente porque este entorno no tiene PostgreSQL local.
- Sintaxis/transpilación de los 11 archivos TypeScript: satisfactoria.
- `tests/smoke.py`: comprobación de sintaxis pendiente de ejecutar contra un backend y PostgreSQL reales.
- Compilación completa de Angular y validación de templates pendiente: el registro npm no terminó de instalar dependencias en este entorno.
- Migración V7 y pruebas HTTP de aprobación, rechazo y entrega de contraseña pendientes de ejecutar en la base local del usuario.

### Importante
La contraseña temporal se entrega una sola vez después de verificar la contraseña privada de solicitud. Las solicitudes anteriores a V7 que no tienen hash de contraseña privada deben resolverse manualmente desde el panel administrativo o volver a enviarse; el flujo de recuperación con clave privada aplica a nuevas solicitudes.
