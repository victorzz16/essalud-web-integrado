-- Solicitudes de acceso para asegurados y profesionales.
-- Las cuentas se crean únicamente cuando un administrador aprueba la solicitud.
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS access_requests (
    id BIGSERIAL PRIMARY KEY,
    request_type VARCHAR(12) NOT NULL CHECK (request_type IN ('PACIENTE','MEDICO')),
    name VARCHAR(100) NOT NULL,
    dni VARCHAR(8) NOT NULL CHECK (dni ~ '^[0-9]{8}$'),
    email VARCHAR(150) NOT NULL,
    specialty_id BIGINT REFERENCES specialties(id),
    facility_code VARCHAR(30) REFERENCES facilities(code),
    status VARCHAR(12) NOT NULL DEFAULT 'PENDIENTE'
        CHECK (status IN ('PENDIENTE','APROBADA','RECHAZADA')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    reviewed_at TIMESTAMPTZ,
    reviewed_by BIGINT REFERENCES users(id),
    assigned_user_id BIGINT REFERENCES users(id),
    review_note VARCHAR(500),
    CONSTRAINT access_requests_type_fields_check CHECK (
        (request_type='PACIENTE' AND specialty_id IS NULL AND facility_code IS NULL)
        OR
        (request_type='MEDICO' AND specialty_id IS NOT NULL AND facility_code IS NOT NULL)
    )
);

-- Impide que existan dos solicitudes abiertas con el mismo DNI o correo.
CREATE UNIQUE INDEX IF NOT EXISTS access_requests_pending_dni_unique
    ON access_requests(dni) WHERE status='PENDIENTE';

CREATE UNIQUE INDEX IF NOT EXISTS access_requests_pending_email_unique
    ON access_requests(lower(btrim(email))) WHERE status='PENDIENTE';

CREATE INDEX IF NOT EXISTS access_requests_status_created_idx
    ON access_requests(status, created_at DESC);
