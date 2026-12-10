'use strict';

const AREAS = [
  'IA y agentes', 'Automatización', 'CRM y ventas', 'Marketing y contenido', 'Diseño y video',
  'Desarrollo y código', 'Datos y scraping', 'Productividad', 'Negocio y finanzas', 'Aprendizaje', 'Otro'
];
const PRICES = ['Gratis', 'Freemium', 'Pago', 'Open source', 'Desconocido'];
// Estado de uso que decide la persona
const STATUSES = ['por_probar', 'probada', 'en_uso', 'descartada'];
// Estado del procesamiento automático
const STATES = ['queued', 'processing', 'ready', 'error'];
const VIDEO_PLATFORMS = ['instagram', 'facebook', 'tiktok', 'youtube', 'x', 'threads', 'linkedin'];

module.exports = { AREAS, PRICES, STATUSES, STATES, VIDEO_PLATFORMS };
