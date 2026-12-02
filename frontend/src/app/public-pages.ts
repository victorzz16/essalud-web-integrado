import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

@Component({
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <main class="public-info-page">
      <div class="public-info-heading">
        <span class="eyebrow">CENTRO DE ORIENTACIÓN</span>
        <h1>Preguntas frecuentes</h1>
        <p>Encuentra respuestas rápidas sobre el acceso, las solicitudes y el uso de Mi Salud.</p>
      </div>
      <section class="faq-list">
        @for(item of faqs; track item.question) {
          <details class="faq-item">
            <summary>{{item.question}}</summary>
            <p>{{item.answer}}</p>
          </details>
        }
      </section>
      <div class="public-help-cta">
        <div><strong>¿Necesitas más ayuda?</strong><p>Abre el asistente Mi Salud para recibir orientación.</p></div>
        <a routerLink="/login" fragment="login">Volver al inicio de sesión</a>
      </div>
    </main>
  `
})
export class HelpPage {
  faqs = [
    { question: '¿Cómo solicito mis credenciales como asegurado?', answer: 'En la pantalla de inicio selecciona “Solicitar mis credenciales”. Completa tus nombres, DNI, correo electrónico, sede de referencia y crea una contraseña de solicitud. Guárdala: la necesitarás para recibir tus credenciales.' },
    { question: '¿Cómo puedo revisar mi solicitud?', answer: 'Selecciona “Revisar mi solicitud” e ingresa el mismo DNI y correo electrónico que utilizaste al enviarla. Verás si está pendiente, aprobada o rechazada. Si fue aprobada, ingresa también tu contraseña de solicitud para recibir la contraseña de acceso una sola vez.' },
    { question: '¿Qué hago si mi solicitud fue aprobada?', answer: 'Cuando tu solicitud sea aprobada, ingresa tu contraseña de solicitud en “Revisar mi solicitud”. El sistema te mostrará una sola vez la contraseña temporal asignada por el administrador. Guárdala y úsala junto con tu correo para iniciar sesión.' },
    { question: '¿Puedo cambiar mi contraseña?', answer: 'Sí. Inicia sesión, abre “Mi perfil” y utiliza la sección “Seguridad de la cuenta”. Debes ingresar tu contraseña actual y confirmar la nueva.' },
    { question: '¿Cómo solicita acceso un profesional de salud?', answer: 'Selecciona “Solicitar acceso profesional”, registra tus datos, especialidad y sede donde deseas trabajar. La solicitud queda pendiente hasta la revisión del administrador.' },
    { question: '¿Cómo reservo una cita?', answer: 'Una vez que tu cuenta de paciente esté habilitada, inicia sesión, entra en “Reservar cita”, elige especialidad o profesional, selecciona un horario disponible y confirma la reserva.' },
    { question: '¿Mi Salud está conectado a los sistemas oficiales de EsSalud?', answer: 'No. Mi Salud es un prototipo académico de demostración. Los datos de establecimientos, profesionales, horarios y cobertura son referenciales y no consultan sistemas oficiales de EsSalud.' }
  ];
}

@Component({
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <main class="public-info-page about-page">
      <div class="about-hero">
        <span class="eyebrow light">SOBRE EL PROYECTO</span>
        <h1>Mi Salud</h1>
        <p class="about-lead">Tu salud. Tu tranquilidad. Un solo lugar.</p>
        <p>Una propuesta académica para organizar la consulta externa y facilitar la gestión de citas médicas mediante una plataforma web.</p>
      </div>
      <section class="about-cards">
        <article><span>01</span><h2>¿Qué es Mi Salud?</h2><p>Es un prototipo de sistema web que permite explorar profesionales y especialidades, consultar horarios, gestionar reservas y revisar la información de una cuenta.</p></article>
        <article><span>02</span><h2>¿Cuál es su objetivo?</h2><p>Demostrar cómo una experiencia digital sencilla puede ordenar el proceso de solicitud de acceso, consulta de disponibilidad y seguimiento de citas.</p></article>
        <article><span>03</span><h2>Acceso controlado</h2><p>Las cuentas de asegurados y profesionales se habilitan mediante solicitudes revisadas por un administrador. No existe registro directo de pacientes.</p></article>
      </section>
      <div class="about-disclaimer">
        <strong>Importante: prototipo académico</strong>
        <p>Este proyecto no constituye un servicio oficial de EsSalud, no verifica aseguramiento real y no reemplaza sus canales de atención. Los datos y establecimientos mostrados son de demostración.</p>
      </div>
      <a class="primary about-back" routerLink="/login">Volver al inicio de sesión</a>
    </main>
  `
})
export class AboutPage {}

@Component({
  selector: 'app-public-header',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <header class="public-header">
      <a routerLink="/login" class="brand">
        <img class="brand-logo" src="/images/clinic-logo.svg" alt="Mi Salud">
        <span>Mi Salud<small>CITAS MÉDICAS</small></span>
      </a>
      <nav aria-label="Navegación de ayuda">
        <a routerLink="/ayuda">⌕ <span>Ayuda y preguntas frecuentes</span></a>
        <a routerLink="/sobre-nosotros">ⓘ <span>Sobre Mi Salud</span></a>
        <a class="public-login-link" routerLink="/login">Iniciar sesión</a>
      </nav>
    </header>
  `
})
export class PublicHeader {}

type ChatMessage = { from: 'bot' | 'user'; text: string };

@Component({
  selector: 'app-support-widget',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    @if(open) {
      <section class="help-chat-panel" role="dialog" aria-modal="false" aria-label="Asistente Mi Salud">
        <div class="help-chat-header">
          <div class="help-chat-avatar">✚</div>
          <div><strong>Asistente Mi Salud</strong><small>Centro de orientación</small></div>
          <button type="button" aria-label="Cerrar asistente" (click)="open=false">×</button>
        </div>
        <div class="help-chat-body" #chatBody>
          <div class="help-chat-welcome">
            <strong>¡Hola! ¿En qué podemos ayudarte?</strong>
            <p>Selecciona una categoría para consultar información de Mi Salud.</p>
          </div>
          @for(m of messages; track $index) {
            <div class="help-chat-message" [class.user]="m.from==='user'">
              {{m.text}}
            </div>
          }
          @if(messages.length===0) {
            <div class="help-chat-options">
              @for(topic of topics; track topic) {
                <button type="button" (click)="choose(topic)">{{topic}}</button>
              }
            </div>
          } @else {
            <div class="help-chat-options compact">
              @for(topic of topics; track topic) {
                <button type="button" (click)="choose(topic)">{{topic}}</button>
              }
            </div>
          }
        </div>
        <form class="help-chat-input" (ngSubmit)="send()">
          <input name="chatText" [(ngModel)]="draft" maxlength="300" placeholder="Escribe tu consulta…" aria-label="Escribe tu consulta">
          <button type="submit" [disabled]="!draft.trim()" aria-label="Enviar consulta">➤</button>
        </form>
        <div class="help-chat-caption">Asistente automático con respuestas informativas</div>
      </section>
    }
    <button class="help-chat-bubble" type="button" (click)="open=!open" [attr.aria-expanded]="open">
      <span class="help-bubble-icon">◉</span>
      {{open?'Cerrar ayuda':'¿Necesitas ayuda?'}}
    </button>
  `
})
export class SupportWidget {
  open = false;
  draft = '';
  topics = [
    'Solicitudes y credenciales',
    'Revisar mi solicitud',
    'Reservar una cita',
    'Profesionales y sedes',
    'Perfil y contraseña',
    'Sobre el proyecto'
  ];
  messages: ChatMessage[] = [];

  private answerFor(text: string): string {
    const q = text.toLocaleLowerCase('es-PE');
    if (q.includes('solicitud') && (q.includes('revis') || q.includes('estado'))) {
      return 'Para revisar tu solicitud, vuelve al inicio y selecciona “Revisar mi solicitud”. Ingresa el DNI y el correo que registraste. El sistema indicará si está pendiente, aprobada o rechazada.';
    }
    if (q.includes('credencial') || q.includes('solicitud') || q.includes('asegurado')) {
      return 'Si eres asegurado, selecciona “Solicitar mis credenciales”. Completa nombre, DNI, correo, sede de referencia y crea una contraseña de solicitud. El administrador revisará tus datos. Si aprueba la solicitud, podrás ingresar la contraseña de solicitud en “Revisar mi solicitud” para recibir una sola vez tu contraseña temporal.';
    }
    if (q.includes('cita') || q.includes('reserv')) {
      return 'Para reservar una cita necesitas una cuenta de paciente habilitada. Inicia sesión, abre “Reservar cita”, elige una especialidad o profesional y selecciona un horario disponible.';
    }
    if (q.includes('profesional') || q.includes('médico') || q.includes('medico') || q.includes('especialidad')) {
      return 'Los profesionales deben seleccionar “Solicitar acceso profesional” y registrar sus datos, especialidad y sede donde desean trabajar. El administrador revisará la solicitud.';
    }
    if (q.includes('contraseña') || q.includes('contrasena') || q.includes('perfil') || q.includes('clave')) {
      return 'Puedes cambiar tu contraseña cuando quieras desde Mi perfil, en la sección “Seguridad de la cuenta”. Necesitarás tu contraseña actual y confirmar la nueva.';
    }
    if (q.includes('proyecto') || q.includes('essalud') || q.includes('oficial')) {
      return 'Mi Salud es un prototipo académico. No está integrado oficialmente con EsSalud ni consulta sus sistemas de aseguramiento, sedes o disponibilidad real.';
    }
    return 'Puedo orientarte sobre solicitudes y credenciales, revisión de solicitudes, reserva de citas, profesionales, sedes, perfil y contraseñas. Elige una categoría o escribe una consulta más específica.';
  }

  choose(topic: string) {
    this.messages.push({ from: 'user', text: topic });
    this.messages.push({ from: 'bot', text: this.answerFor(topic) });
  }

  send() {
    const text = this.draft.trim();
    if (!text) return;
    this.messages.push({ from: 'user', text });
    this.messages.push({ from: 'bot', text: this.answerFor(text) });
    this.draft = '';
  }
}
