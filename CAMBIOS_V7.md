# Cambios V7

- Corrección del rechazo de solicitudes: endpoint sin cuerpo JSON.
- Aprobación: cuerpo JSON simplificado `{ "password": "..." }`.
- Contraseña privada de solicitud obligatoria para asegurados y profesionales.
- Consulta de estado con DNI y correo.
- Recuperación de contraseña temporal con verificación de la clave privada; entrega de una sola vez.
- Contraseña temporal protegida con BCrypt + AES-GCM hasta su entrega.
- Cambio de contraseña desde Perfil sigue siendo voluntario.
- Script local conserva clave estable de cifrado/JWT en `backend/.local-jwt-secret`.
- Migración Flyway V7.
