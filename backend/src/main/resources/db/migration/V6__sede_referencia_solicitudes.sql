-- La sede de referencia es obligatoria para asegurados y profesionales.
ALTER TABLE access_requests
    DROP CONSTRAINT IF EXISTS access_requests_type_fields_check;

-- Compatibilidad: solicitudes antiguas de asegurados no guardaban sede.
UPDATE access_requests
SET facility_code = COALESCE(
    (SELECT code FROM facilities WHERE code = 'LIMA-REBA' AND active = TRUE),
    (SELECT code FROM facilities WHERE active = TRUE ORDER BY code LIMIT 1)
)
WHERE request_type = 'PACIENTE' AND facility_code IS NULL;

ALTER TABLE access_requests
    ADD CONSTRAINT access_requests_type_fields_check CHECK (
        (request_type = 'PACIENTE' AND specialty_id IS NULL AND facility_code IS NOT NULL)
        OR
        (request_type = 'MEDICO' AND specialty_id IS NOT NULL AND facility_code IS NOT NULL)
    );

-- El cambio de contraseña queda disponible desde Perfil, pero no es obligatorio
-- durante el primer inicio de sesión de las cuentas aprobadas.
UPDATE users
SET must_change_password = FALSE
WHERE must_change_password = TRUE;
