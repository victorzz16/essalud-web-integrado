package pe.edu.citas;

import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.Locale;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    final JdbcTemplate db;
    final PasswordEncoder passwords;
    final JwtEncoder jwt;
    final CredentialCrypto credentialCrypto;

    AuthController(JdbcTemplate db, PasswordEncoder passwords, JwtEncoder jwt,
                   CredentialCrypto credentialCrypto) {
        this.db = db;
        this.passwords = passwords;
        this.jwt = jwt;
        this.credentialCrypto = credentialCrypto;
    }

    record Login(
        @NotBlank(message = "Ingresa tu correo electrónico.")
        @Email(message = "Ingresa un correo electrónico válido.")
        @Size(max = 150, message = "El correo no puede superar 150 caracteres.")
        String email,
        @NotBlank(message = "Ingresa tu contraseña.")
        String password
    ) {}

    record AccessRequest(
        @NotBlank(message = "Selecciona el tipo de solicitud.")
        @Pattern(regexp = "PACIENTE|MEDICO", message = "El tipo de solicitud no es válido.")
        String type,
        @NotBlank(message = "Ingresa tus nombres y apellidos.")
        @Size(min = 2, max = 100, message = "El nombre debe tener entre 2 y 100 caracteres.")
        String name,
        @NotBlank(message = "Ingresa tu DNI.")
        @Pattern(regexp = "^[0-9]{8}$", message = "El DNI debe contener exactamente 8 dígitos numéricos.")
        String dni,
        @NotBlank(message = "Ingresa tu correo electrónico.")
        @Email(message = "Ingresa un correo electrónico válido.")
        @Size(max = 150, message = "El correo no puede superar 150 caracteres.")
        String email,
        @NotBlank(message = "Crea una contraseña de solicitud para verificar tu identidad.")
        @Size(min = 8, max = 64, message = "La contraseña de solicitud debe tener entre 8 y 64 caracteres.")
        String requestPassword,
        Long specialtyId,
        @NotBlank(message = "Selecciona una sede de referencia.")
        @Size(max = 30, message = "La sede seleccionada no es válida.")
        String facilityCode
    ) {}

    @GetMapping("/options")
    public Map<String, Object> requestOptions() {
        return Map.of(
            "specialties", db.queryForList(
                "SELECT id,name FROM specialties WHERE active=TRUE ORDER BY name"
            ),
            "facilities", db.queryForList(
                "SELECT code,name,region,district FROM facilities WHERE active=TRUE ORDER BY region,name"
            )
        );
    }

    @PostMapping("/requests")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> createAccessRequest(@Valid @RequestBody AccessRequest request) {
        String type = request.type().trim().toUpperCase(Locale.ROOT);
        String name = UserValidation.cleanName(request.name());
        String dni = request.dni().trim();
        String email = UserValidation.normalizeEmail(request.email());

        UserValidation.validateName(name);
        UserValidation.validatePassword(request.requestPassword());
        UserValidation.ensureUniqueIdentity(db, dni, email);

        Long specialtyId = null;
        String facilityCode = request.facilityCode() == null ? "" : request.facilityCode().trim();

        // La sede de referencia es obligatoria tanto para asegurados como para profesionales.
        BookingService.require(db.queryForObject(
            "SELECT count(*) FROM facilities WHERE code=? AND active=TRUE",
            Long.class, facilityCode) == 1,
            400, "Selecciona una sede de referencia válida y activa.");

        if ("MEDICO".equals(type)) {
            BookingService.require(request.specialtyId() != null && request.specialtyId() > 0,
                400, "Selecciona una especialidad.");
            BookingService.require(db.queryForObject(
                "SELECT count(*) FROM specialties WHERE id=? AND active=TRUE",
                Long.class, request.specialtyId()) == 1,
                400, "La especialidad seleccionada no está disponible.");
            specialtyId = request.specialtyId();
        }

        BookingService.require(db.queryForObject("""
            SELECT count(*) FROM access_requests
            WHERE status='PENDIENTE' AND (dni=? OR lower(btrim(email))=lower(btrim(?)))
            """, Long.class, dni, email) == 0,
            409, "Ya existe una solicitud pendiente con ese DNI o correo electrónico. Espera la revisión administrativa.");

        try {
            db.update("""
                INSERT INTO access_requests(
                    request_type,name,dni,email,request_password_hash,specialty_id,facility_code
                )
                VALUES(?,?,?,?,?,?,?)
                """, type, name, dni, email, passwords.encode(request.requestPassword()),
                specialtyId, facilityCode);
        } catch (DuplicateKeyException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                "Ya existe una solicitud pendiente con esos datos. Verifica tu DNI y correo.");
        }
        return Map.of("message", "Solicitud enviada. El administrador revisará tus datos.");
    }

    record RequestStatusLookup(
        @NotBlank(message = "Ingresa tu DNI.")
        @Pattern(regexp = "^[0-9]{8}$", message = "El DNI debe contener exactamente 8 dígitos.")
        String dni,
        @NotBlank(message = "Ingresa tu correo electrónico.")
        @Email(message = "Ingresa un correo electrónico válido.")
        @Size(max = 150, message = "El correo no puede superar 150 caracteres.")
        String email
    ) {}

    /**
     * Consulta pública de estado. Nunca devuelve contraseñas ni datos de la cuenta:
     * el DNI y correo no son un segundo factor suficiente para revelar credenciales.
     */
    @PostMapping("/requests/status")
    public Map<String, Object> requestStatus(@Valid @RequestBody RequestStatusLookup request) {
        String dni = request.dni().trim();
        String email = UserValidation.normalizeEmail(request.email());
        var rows = db.queryForList("""
            SELECT status, request_type, request_password_hash,
                   assigned_password_ciphertext, credentials_released_at
            FROM access_requests
            WHERE dni=? AND lower(btrim(email))=?
            ORDER BY created_at DESC
            LIMIT 1
            """, dni, email);

        if (rows.isEmpty()) {
            return Map.of(
                "status", "NO_ENCONTRADA",
                "credentialsAvailable", false,
                "credentialsReleased", false,
                "message", "No encontramos una solicitud con ese DNI y correo. Verifica los datos o envía una nueva solicitud."
            );
        }

        var row = rows.getFirst();
        String status = row.get("status").toString();
        String type = row.get("request_type").toString();
        boolean released = row.get("credentials_released_at") != null;
        boolean credentialsAvailable = "APROBADA".equals(status)
            && row.get("request_password_hash") != null
            && row.get("assigned_password_ciphertext") != null
            && !released;
        String message = switch (status) {
            case "APROBADA" -> credentialsAvailable
                ? "¡Tu solicitud fue aprobada! Introduce la contraseña de solicitud que creaste para recibir tu contraseña de acceso. La contraseña de acceso se mostrará una sola vez."
                : released
                    ? "Tu solicitud fue aprobada y tus credenciales ya fueron entregadas. Si no guardaste tu contraseña, comunícate con el administrador para solicitar un restablecimiento."
                    : "Tu solicitud fue aprobada. Esta solicitud no cuenta con una clave de verificación habilitada; comunícate con el administrador para recibir orientación.";
            case "RECHAZADA" -> "Tu solicitud fue rechazada. Si consideras que existe un error, comunícate con el administrador para recibir orientación.";
            default -> "Tu solicitud sigue en revisión. Inténtalo más tarde.";
        };
        return Map.of(
            "status", status,
            "type", type,
            "credentialsAvailable", credentialsAvailable,
            "credentialsReleased", released,
            "message", message
        );
    }

    record RetrieveCredentials(
        @NotBlank(message = "Ingresa tu DNI.")
        @Pattern(regexp = "^[0-9]{8}$", message = "El DNI debe contener exactamente 8 dígitos.")
        String dni,
        @NotBlank(message = "Ingresa tu correo electrónico.")
        @Email(message = "Ingresa un correo electrónico válido.")
        @Size(max = 150, message = "El correo no puede superar 150 caracteres.")
        String email,
        @NotBlank(message = "Ingresa tu contraseña de solicitud.")
        @Size(min = 8, max = 64, message = "La contraseña de solicitud debe tener entre 8 y 64 caracteres.")
        String requestPassword
    ) {}

    /**
     * Entrega una sola vez la contraseña asignada por el administrador, únicamente
     * después de validar DNI, correo y la clave privada elegida al enviar la solicitud.
     */
    @PostMapping("/requests/retrieve-credentials")
    @Transactional
    public Map<String, Object> retrieveCredentials(@Valid @RequestBody RetrieveCredentials request) {
        String dni = request.dni().trim();
        String email = UserValidation.normalizeEmail(request.email());

        var rows = db.queryForList("""
            SELECT id, status, request_password_hash, assigned_password_ciphertext,
                   credentials_released_at
            FROM access_requests
            WHERE dni=? AND lower(btrim(email))=?
            ORDER BY created_at DESC
            LIMIT 1
            FOR UPDATE
            """, dni, email);

        BookingService.require(!rows.isEmpty(), 400,
            "No pudimos validar la solicitud. Revisa el DNI, el correo y la contraseña de solicitud.");
        var row = rows.getFirst();
        BookingService.require("APROBADA".equals(row.get("status")), 409,
            "La solicitud todavía no está aprobada.");
        BookingService.require(row.get("credentials_released_at") == null, 409,
            "Las credenciales ya fueron entregadas. Si no las conservas, solicita un restablecimiento al administrador.");
        BookingService.require(row.get("request_password_hash") != null
                && row.get("assigned_password_ciphertext") != null,
            409, "Esta solicitud no tiene habilitada la entrega segura de credenciales. Contacta al administrador.");

        String storedHash = row.get("request_password_hash").toString();
        BookingService.require(passwords.matches(request.requestPassword(), storedHash), 400,
            "La contraseña de solicitud no es correcta. Verifica la clave que creaste al enviar tu solicitud.");

        String issuedPassword = credentialCrypto.decrypt(row.get("assigned_password_ciphertext").toString());
        long requestId = ((Number) row.get("id")).longValue();
        db.update("""
            UPDATE access_requests
            SET credentials_released_at=now(),
                assigned_password_ciphertext=NULL,
                request_password_hash=NULL
            WHERE id=?
            """, requestId);

        return Map.of(
            "message", "Identidad verificada. Guarda tu contraseña de acceso; solo se mostrará esta vez. Puedes cambiarla cuando quieras desde Perfil.",
            "password", issuedPassword
        );
    }

    /**
     * El alta directa queda deshabilitada: todas las cuentas deben ser aprobadas
     * desde el panel administrativo mediante una solicitud de acceso.
     */
    @PostMapping("/register")
    public Map<String, Object> registerDisabled() {
        throw new ResponseStatusException(HttpStatus.FORBIDDEN,
            "El registro directo está deshabilitado. Solicita tus credenciales y espera la aprobación del administrador.");
    }

    @PostMapping("/login")
    public Map<String, Object> login(@Valid @RequestBody Login request) {
        String email = UserValidation.normalizeEmail(request.email());
        var rows = db.queryForList(
            "SELECT * FROM users WHERE lower(btrim(email)) = lower(btrim(?)) AND active = true",
            email
        );

        if (rows.isEmpty()
            || !passwords.matches(request.password(), (String) rows.getFirst().get("password"))) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Credenciales incorrectas");
        }

        var user = rows.getFirst();
        var now = Instant.now();
        boolean mustChangePassword = Boolean.TRUE.equals(user.get("must_change_password"));
        var claims = JwtClaimsSet.builder()
            .issuer("essalud-demo")
            .subject(user.get("id").toString())
            .issuedAt(now)
            .expiresAt(now.plusSeconds(3600))
            .claim("role", user.get("role"))
            .claim("must_change_password", mustChangePassword)
            .build();

        String token = jwt.encode(
            JwtEncoderParameters.from(
                JwsHeader.with(MacAlgorithm.HS256).build(),
                claims
            )
        ).getTokenValue();

        var response = new HashMap<String, Object>();
        response.put("token", token);
        response.put("name", user.get("name"));
        response.put("role", user.get("role"));
        response.put("photo_data", user.get("photo_data"));
        response.put("must_change_password", mustChangePassword);
        return response;
    }
}
