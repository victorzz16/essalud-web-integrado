# Mi Salud V7 — corrección de aprobación y entrega segura de credenciales

## Cambios de esta versión

1. El asegurado y el profesional crean una **contraseña privada de solicitud** (8–64 caracteres) al enviar sus datos.
2. El administrador aprueba o rechaza desde Administración → Solicitudes.
3. Al aprobar, el administrador asigna una contraseña temporal. Se almacena con BCrypt para el login y cifrada con AES-GCM para su entrega.
4. La consulta pública de estado solicita DNI y correo. Si está APROBADA, habilita un segundo formulario para la contraseña privada de solicitud.
5. Si la clave privada es correcta, se entrega la contraseña temporal **una sola vez**. El valor cifrado y el hash de la clave se eliminan después de la entrega.
6. El primer inicio de sesión no obliga a cambiar la contraseña. El usuario puede cambiarla voluntariamente desde Perfil.
7. El rechazo no envía un cuerpo JSON; el endpoint fue simplificado para evitar fallos de deserialización.
8. El endpoint de aprobación acepta un objeto JSON simple `{ "password": "..." }` y valida la contraseña explícitamente.

## Actualización local desde V6

La V7 añade la migración Flyway `V7__clave_solicitud_y_entrega_segura.sql`. No borra ni recrea las tablas anteriores.

Mantén la misma base de pruebas:
- Base: `essalud_citas_pruebas`
- Usuario: `essalud_pruebas`
- URL: `jdbc:postgresql://localhost:5432/essalud_citas_pruebas`

En CMD, desde la carpeta que contiene `iniciar-backend.ps1`:

```cmd
set "DB_URL=jdbc:postgresql://localhost:5432/essalud_citas_pruebas"
set "DB_USER=essalud_pruebas"
powershell -NoProfile -ExecutionPolicy Bypass -File ".\iniciar-backend.ps1"
```

El script solicita la contraseña PostgreSQL y la contraseña demo. En el primer inicio V7 creará `backend/.local-jwt-secret`; conserva ese archivo entre reinicios. Es una clave local privada excluida de Git y se usa también para cifrar las contraseñas temporales aún no entregadas.

En otra ventana CMD, desde la misma carpeta:

```cmd
powershell -NoProfile -ExecutionPolicy Bypass -File ".\iniciar-frontend.ps1"
```

Abrir `http://localhost:4200`.

## Prueba funcional recomendada

1. En la pantalla pública, enviar una solicitud ficticia como asegurado. Crear una contraseña privada de solicitud y guardar esa clave.
2. Entrar como `admin@demo.pe` y abrir Administración → Solicitudes.
3. Escribir una contraseña temporal de al menos 8 caracteres y pulsar **Aprobar y crear cuenta**.
4. Cerrar sesión administrativa o abrir una ventana privada.
5. Ir a Revisar mi solicitud, ingresar DNI y correo.
6. La pantalla debe mostrar APROBADA y pedir la contraseña privada de solicitud.
7. Ingresar la clave privada. La contraseña temporal debe aparecer una sola vez; copiarla y guardarla.
8. Iniciar sesión con el correo y la contraseña temporal. No debe exigir cambio de contraseña.
9. Verificar el cambio voluntario desde Perfil.
10. Para una solicitud de prueba separada, usar **Rechazar solicitud** y comprobar que el estado sea RECHAZADA.

## Seguridad y compatibilidad

- No se almacena la contraseña privada en texto plano; se guarda como hash BCrypt.
- La contraseña temporal se almacena como hash BCrypt y además cifrada con AES-GCM hasta la entrega.
- La contraseña temporal solo se devuelve una vez tras verificar DNI, correo y contraseña privada.
- No cambies `JWT_SECRET` ni `CREDENTIALS_ENCRYPTION_SECRET` mientras existan credenciales aprobadas pendientes de entrega. En Render, configura un `CREDENTIALS_ENCRYPTION_SECRET` estable de al menos 32 caracteres y conserva su valor en futuros despliegues.
- Las solicitudes creadas antes de V7 no tienen hash de contraseña privada. Si se aprueban, el panel puede seguir mostrando la contraseña temporal al administrador durante esa sesión para entrega manual; el flujo de recuperación con clave privada aplica a las solicitudes nuevas.
- La base de producción no debe actualizarse hasta que estas pruebas locales finalicen correctamente.
