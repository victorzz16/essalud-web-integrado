import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Api, Session, Specialty, Facility, message } from './api';

interface RequestStatusResult {
  status: 'PENDIENTE' | 'APROBADA' | 'RECHAZADA' | 'NO_ENCONTRADA';
  type?: 'PACIENTE' | 'MEDICO';
  credentialsAvailable?: boolean;
  credentialsReleased?: boolean;
  message: string;
}

@Component({
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  template: `
<div class="auth auth-refresh">
  <section class="auth-story">
    <a routerLink="/login" class="brand">
      <img class="brand-logo" src="/images/clinic-logo.svg" alt="Mi Salud">
      <span>Mi Salud<small>CITAS MÉDICAS</small></span>
    </a>
    <div class="auth-story-copy">
      <span class="eyebrow light">CERCA DE TI Y DE TU FAMILIA</span>
      <h1>Tu salud.<br>Tu tranquilidad.<br>Un solo lugar.</h1>
      <p>Encuentra tu próximo horario y dedica más tiempo a lo que importa.</p>
      <div class="auth-pills"><span>✓ Reserva sencilla</span><span>✓ Atención organizada</span></div>
    </div>
    <div class="family-background" aria-hidden="true"></div>
  </section>

  <section class="auth-form">
    <div class="form-wrap">
      @if (requestType) {
        <a class="back-login" routerLink="/login">← Volver al inicio de sesión</a>
        <h2>{{requestType==='PACIENTE'?'Solicita tus credenciales':'Solicitud de acceso profesional'}}</h2>
        <p class="muted auth-intro">
          {{requestType==='PACIENTE'
            ? 'Completa tus datos y selecciona tu sede de referencia. El administrador revisará tu solicitud.'
            : 'Completa tus datos profesionales. El administrador revisará tu especialidad y sede solicitada.'}}
        </p>
        @if(error){<div class="alert error" role="alert">{{error}}</div>}
        @if(success){<div class="alert success" role="status">{{success}}</div>}
        @if(optionsLoading){<div class="empty"><p>Cargando especialidades y sedes…</p></div>}
        <form [formGroup]="requestForm" (ngSubmit)="submitRequest()">
          <label>Nombre completo
            <input formControlName="name" autocomplete="name" required minlength="2" maxlength="100" placeholder="Nombres y apellidos">
          </label>
          <label>DNI
            <input formControlName="dni" inputmode="numeric" autocomplete="off" maxlength="8" minlength="8" pattern="[0-9]{8}" required placeholder="Ingresa los 8 dígitos">
            <small class="muted">Debe contener exactamente 8 números.</small>
          </label>
          <label>Correo electrónico
            <input type="email" formControlName="email" autocomplete="email" maxlength="150" required placeholder="tu@correo.pe">
          </label>
          @if(requestType==='MEDICO') {
            <label>Especialidad
              <select formControlName="specialtyId" required>
                <option [ngValue]="0">Selecciona tu especialidad</option>
                @for(s of specialties;track s.id){<option [ngValue]="s.id">{{s.name}}</option>}
              </select>
            </label>
            <label>Sede donde deseas trabajar
              <select formControlName="facilityCode" required>
                <option value="">Selecciona una sede</option>
                @for(f of facilities;track f.code){<option [value]="f.code">{{f.name}} · {{f.district}}</option>}
              </select>
            </label>
            <div class="registration-note">ⓘ La asignación de especialidad y sede queda sujeta a revisión administrativa.</div>
          } @else {
            <label>Sede de referencia
              <select formControlName="facilityCode" required>
                <option value="">Selecciona la sede donde sueles atenderte</option>
                @for(f of facilities;track f.code){<option [value]="f.code">{{f.name}} · {{f.district}}, {{f.region}}</option>}
              </select>
            </label>
            <div class="registration-note">ⓘ Crea una clave privada de solicitud. Si aprueban tu solicitud, la necesitarás junto con tu DNI y correo para recibir tu contraseña de acceso.</div>
          }
          <label>Contraseña de solicitud
            <input type="password" formControlName="requestPassword" autocomplete="new-password" minlength="8" maxlength="64" required placeholder="Crea una clave secreta (8 a 64 caracteres)">
            <small class="muted">La necesitarás para recibir tus credenciales cuando tu solicitud sea aprobada. No es tu contraseña de acceso.</small>
          </label>
          <button class="primary full" [disabled]="busy || optionsLoading">{{busy?'Enviando solicitud…':'Enviar solicitud'}}</button>
        </form>
        <p class="auth-switch">¿Ya enviaste una solicitud? <a routerLink="/revisar-solicitud">Revisa su estado</a></p>
      } @else if (reviewMode) {
        <a class="back-login" routerLink="/login">← Volver al inicio de sesión</a>
        <h2>Revisar mi solicitud</h2>
        <p class="muted auth-intro">Ingresa el DNI y el correo que registraste para consultar el estado de tu solicitud.</p>
        @if(error){<div class="alert error" role="alert">{{error}}</div>}
        @if(success){<div class="alert success" role="status">{{success}}</div>}
        <form [formGroup]="statusForm" (ngSubmit)="checkRequestStatus()">
          <label>DNI
            <input formControlName="dni" inputmode="numeric" maxlength="8" minlength="8" pattern="[0-9]{8}" required placeholder="Ingresa tus 8 dígitos">
          </label>
          <label>Correo electrónico
            <input type="email" formControlName="email" autocomplete="email" maxlength="150" required placeholder="tu@correo.pe">
          </label>
          <button class="primary full" [disabled]="statusBusy">{{statusBusy?'Consultando…':'Consultar estado'}}</button>
        </form>
        @if(statusResult){
          <section class="request-status-card" [class.status-approved]="statusResult.status==='APROBADA'" [class.status-rejected]="statusResult.status==='RECHAZADA'" [class.status-pending]="statusResult.status==='PENDIENTE'" role="status" aria-live="polite">
            <span class="request-status-icon">{{statusResult.status==='APROBADA'?'✓':statusResult.status==='RECHAZADA'?'!':statusResult.status==='PENDIENTE'?'◷':'?'}}</span>
            <div>
              <strong>{{statusTitle(statusResult.status)}}</strong>
              <p>{{statusResult.message}}</p>
              @if(statusResult.status==='APROBADA' && statusResult.credentialsAvailable){
                <form class="credential-claim-form" [formGroup]="credentialForm" (ngSubmit)="retrieveCredentials()">
                  <label>Contraseña de solicitud
                    <input type="password" formControlName="requestPassword" autocomplete="off" minlength="8" maxlength="64" required placeholder="Ingresa la clave que creaste al solicitar acceso">
                  </label>
                  <button class="primary full" type="submit" [disabled]="credentialBusy">{{credentialBusy?'Verificando…':'Verificar y recibir mi contraseña'}}</button>
                </form>
              } @else if(statusResult.status==='APROBADA' && statusResult.credentialsReleased) {
                <small>La contraseña ya fue entregada una vez. Si no la guardaste, comunícate con el administrador para solicitar un restablecimiento.</small>
              }
            </div>
          </section>
        }
        @if(revealedPassword){
          <section class="credential-reveal" role="status" aria-live="polite">
            <strong>¡Identidad verificada! Esta es tu contraseña de acceso.</strong>
            <code>{{revealedPassword}}</code>
            <button class="secondary" type="button" (click)="copyRevealedPassword()">Copiar contraseña</button>
            <p>Guárdala en un lugar seguro. Solo se muestra esta vez. Después podrás cambiarla desde el apartado Perfil si lo deseas.</p>
          </section>
        }
        <p class="auth-switch">¿Aún no has enviado tu solicitud? <a routerLink="/solicitar-credenciales">Solicitar credenciales</a></p>
      } @else {
        <h2>Te damos la bienvenida</h2>
        <p class="muted auth-intro">Inicia sesión para continuar con tu atención.</p>
        @if(error){<div class="alert error" role="alert">{{error}}</div>}
        <form [formGroup]="loginForm" (ngSubmit)="submitLogin()">
          <label>Correo electrónico
            <input type="email" formControlName="email" autocomplete="username" maxlength="150" required placeholder="tu@correo.pe">
          </label>
          <label>Contraseña
            <div class="password-field">
              <input [type]="showPassword?'text':'password'" formControlName="password" autocomplete="current-password" required placeholder="Tu contraseña">
              <button type="button" (click)="showPassword=!showPassword" [attr.aria-label]="showPassword?'Ocultar contraseña':'Mostrar contraseña'">{{showPassword?'Ocultar':'Mostrar'}}</button>
            </div>
          </label>
          <button class="primary full" [disabled]="busy">{{busy?'Ingresando…':'Iniciar sesión'}}</button>
        </form>

        <div class="access-request-links">
          <div>
            <strong>¿Estás asegurado?</strong>
            <p>Solicita tus credenciales para acceder a Mi Salud.</p>
            <a routerLink="/solicitar-credenciales">Solicitar mis credenciales →</a>
          </div>
          <div>
            <strong>¿Eres profesional de la salud?</strong>
            <p>Solicita acceso para gestionar tu agenda de atención.</p>
            <a routerLink="/solicitar-acceso-profesional">Solicitar acceso profesional →</a>
          </div>
          <div class="review-request-link">
            <strong>¿Ya enviaste tu solicitud?</strong>
            <p>Consulta si está pendiente, aprobada o rechazada.</p>
            <a routerLink="/revisar-solicitud">Revisar mi solicitud →</a>
          </div>
        </div>
      }
    </div>
  </section>
</div>`
})
export class Login implements OnInit {
  api = inject(Api);
  router = inject(Router);
  fb = inject(FormBuilder);
  busy = false;
  error = '';
  success = '';
  showPassword = false;
  optionsLoading = false;
  statusBusy = false;
  statusResult: RequestStatusResult | null = null;
  specialties: Specialty[] = [];
  facilities: Facility[] = [];

  loginForm = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email, Validators.maxLength(150)]],
    password: ['', [Validators.required]]
  });

  requestForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
    dni: ['', [Validators.required, Validators.pattern(/^[0-9]{8}$/)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(150)]],
    requestPassword: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(64)]],
    specialtyId: [0],
    facilityCode: ['', [Validators.required, Validators.maxLength(30)]]
  });

  statusForm = this.fb.nonNullable.group({
    dni: ['', [Validators.required, Validators.pattern(/^[0-9]{8}$/)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(150)]]
  });

  credentialForm = this.fb.nonNullable.group({
    requestPassword: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(64)]]
  });
  credentialBusy = false;
  revealedPassword: string | null = null;

  get requestType(): 'PACIENTE' | 'MEDICO' | null {
    if (this.router.url.startsWith('/solicitar-credenciales')) return 'PACIENTE';
    if (this.router.url.startsWith('/solicitar-acceso-profesional')) return 'MEDICO';
    return null;
  }

  get reviewMode() { return this.router.url.startsWith('/revisar-solicitud'); }

  ngOnInit() {
    if (this.requestType) this.loadOptions();
  }

  statusTitle(status: RequestStatusResult['status']) {
    if (status === 'APROBADA') return '¡Tu solicitud fue aprobada!';
    if (status === 'RECHAZADA') return 'Tu solicitud fue rechazada';
    if (status === 'PENDIENTE') return 'Tu solicitud sigue en revisión';
    return 'No encontramos tu solicitud';
  }

  private loadOptions() {
    this.optionsLoading = true;
    this.api.get<{ specialties: Specialty[]; facilities: Facility[] }>('/auth/options').subscribe({
      next: options => {
        this.specialties = options.specialties || [];
        this.facilities = options.facilities || [];
        this.optionsLoading = false;
      },
      error: e => {
        this.optionsLoading = false;
        this.error = message(e);
      }
    });
  }

  submitLogin() {
    if (this.busy) return;
    this.error = '';
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      this.error = 'Ingresa un correo electrónico y una contraseña válidos.';
      return;
    }
    const email = this.loginForm.controls.email.value.trim().toLowerCase();
    const password = this.loginForm.controls.password.value;
    this.busy = true;
    this.api.post<Session>('/auth/login', { email, password }).subscribe({
      next: session => {
        this.api.session.set(session);
        // La contraseña temporal no obliga a cambiarla en el primer ingreso.
        this.router.navigateByUrl('/inicio');
        this.busy = false;
      },
      error: e => {
        this.busy = false;
        this.error = message(e);
      }
    });
  }

  submitRequest() {
    if (this.busy || !this.requestType) return;
    this.error = '';
    this.success = '';
    if (this.requestForm.invalid) {
      this.requestForm.markAllAsTouched();
      this.error = 'Completa correctamente todos los campos obligatorios.';
      return;
    }
    const v = this.requestForm.getRawValue();
    const name = v.name.trim().replace(/\s+/g, ' ');
    const dni = v.dni.trim();
    const email = v.email.trim().toLowerCase();
    const facilityCode = v.facilityCode.trim();

    if (name.length < 2 || name.length > 100 || !/^[\p{L}][\p{L}\p{M} .'-]{1,99}$/u.test(name)) {
      this.error = 'Ingresa nombres y apellidos válidos.';
      return;
    }
    if (!/^\d{8}$/.test(dni)) {
      this.error = 'El DNI debe contener exactamente 8 dígitos.';
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 150) {
      this.error = 'Ingresa un correo electrónico válido.';
      return;
    }
    if (v.requestPassword.length < 8 || v.requestPassword.length > 64 || !v.requestPassword.trim()) {
      this.error = 'Crea una contraseña de solicitud de entre 8 y 64 caracteres.';
      return;
    }
    if (!this.facilities.some(f => f.code === facilityCode)) {
      this.error = 'Selecciona una sede de referencia válida.';
      return;
    }
    if (this.requestType === 'MEDICO' && !this.specialties.some(s => s.id === v.specialtyId)) {
      this.error = 'Selecciona una especialidad válida.';
      return;
    }

    this.busy = true;
    const payload: any = {
      type: this.requestType, name, dni, email, facilityCode,
      requestPassword: v.requestPassword
    };
    if (this.requestType === 'MEDICO') payload.specialtyId = v.specialtyId;

    this.api.post('/auth/requests', payload).subscribe({
      next: () => {
        this.success = 'Tu solicitud fue enviada correctamente. El administrador revisará tus datos y podrás consultar el estado desde “Revisar mi solicitud”.';
        this.requestForm.reset({ name: '', dni: '', email: '', requestPassword: '', specialtyId: 0, facilityCode: '' });
        this.busy = false;
      },
      error: e => {
        this.busy = false;
        this.error = message(e);
      }
    });
  }

  checkRequestStatus() {
    if (this.statusBusy) return;
    this.error = '';
    this.success = '';
    this.statusResult = null;
    this.revealedPassword = null;
    this.credentialForm.reset({ requestPassword: '' });
    if (this.statusForm.invalid) {
      this.statusForm.markAllAsTouched();
      this.error = 'Ingresa un DNI de 8 dígitos y un correo válido.';
      return;
    }
    const values = this.statusForm.getRawValue();
    this.statusBusy = true;
    this.api.post<RequestStatusResult>('/auth/requests/status', {
      dni: values.dni.trim(),
      email: values.email.trim().toLowerCase()
    }).subscribe({
      next: result => {
        this.statusResult = result;
        this.statusBusy = false;
      },
      error: e => {
        this.error = message(e);
        this.statusBusy = false;
      }
    });
  }

  retrieveCredentials() {
    if (this.credentialBusy || !this.statusResult?.credentialsAvailable) return;
    this.error = '';
    this.success = '';
    this.revealedPassword = null;
    if (this.credentialForm.invalid || this.statusForm.invalid) {
      this.credentialForm.markAllAsTouched();
      this.error = 'Ingresa la contraseña de solicitud que creaste al enviar tus datos.';
      return;
    }
    const identity = this.statusForm.getRawValue();
    const requestPassword = this.credentialForm.controls.requestPassword.value;
    this.credentialBusy = true;
    this.api.post<{ message: string; password: string }>('/auth/requests/retrieve-credentials', {
      dni: identity.dni.trim(),
      email: identity.email.trim().toLowerCase(),
      requestPassword
    }).subscribe({
      next: result => {
        this.revealedPassword = result.password;
        if (this.statusResult) {
          this.statusResult.credentialsAvailable = false;
          this.statusResult.credentialsReleased = true;
          this.statusResult.message = result.message;
        }
        this.credentialForm.reset({ requestPassword: '' });
        this.credentialBusy = false;
      },
      error: e => {
        this.credentialBusy = false;
        this.error = message(e);
      }
    });
  }

  copyRevealedPassword() {
    if (!this.revealedPassword) return;
    if (!navigator.clipboard?.writeText) {
      this.error = 'Tu navegador no permite copiar automáticamente. Selecciona la contraseña y cópiala manualmente.';
      return;
    }
    navigator.clipboard.writeText(this.revealedPassword).then(() => {
      this.success = 'Contraseña copiada. Guárdala en un lugar seguro.';
    }).catch(() => {
      this.error = 'No se pudo copiar automáticamente. Selecciona la contraseña y cópiala manualmente.';
    });
  }

}
