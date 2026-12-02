-- Clave privada de solicitud y entrega única de la contraseña temporal.
ALTER TABLE access_requests
    ADD COLUMN IF NOT EXISTS request_password_hash VARCHAR(100);

ALTER TABLE access_requests
    ADD COLUMN IF NOT EXISTS assigned_password_ciphertext TEXT;

ALTER TABLE access_requests
    ADD COLUMN IF NOT EXISTS credentials_released_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS access_requests_identity_status_idx
    ON access_requests(dni, lower(btrim(email)), created_at DESC);
