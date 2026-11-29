// Wrapper de Kapso (API oficial de WhatsApp Cloud a través de su proxy de Meta)
// para enviar mensajes. Mismas funciones y misma firma que lib/wassenger.js,
// para que el resto del bot no se entere de cuál está usando.
//
// Variables de entorno necesarias:
//   KAPSO_API_KEY          -> clave del proyecto (Kapso > Integrations > API keys)
//   KAPSO_PHONE_NUMBER_ID  -> id del número conectado (Kapso > Phone numbers)
//
// Docs: https://docs.kapso.ai/docs/whatsapp/send-messages/text

import { markBotSentMessage, markBotSentMedia, markBotSentMessageId } from './upstash.js';

const KAPSO_URL = process.env.KAPSO_API_BASE_URL || 'https://api.kapso.ai/meta/whatsapp/v24.0';
const KAPSO_API_KEY = process.env.KAPSO_API_KEY;
const KAPSO_PHONE_NUMBER_ID = process.env.KAPSO_PHONE_NUMBER_ID;
const NOTIFICATION_PHONE = process.env.NOTIFICATION_PHONE || '34620067712';

const headers = {
  'Content-Type': 'application/json',
  'X-API-Key': KAPSO_API_KEY
};

// Meta quiere el número en formato internacional SIN el "+" y sin sufijos.
function normalizarTelefono(phone) {
  return String(phone || '')
    .replace(/@c\.us$/, '')
    .replace(/@s\.whatsapp\.net$/, '')
    .replace(/[^0-9]/g, '');
}

// El segundo parámetro (deviceId en Wassenger) aquí es el phone_number_id.
// Se acepta para no cambiar las llamadas existentes, pero si no viene usamos
// el de la variable de entorno.
function numeroDeEnvio(deviceId) {
  const id = deviceId || KAPSO_PHONE_NUMBER_ID;
  if (!id) throw new Error('Falta KAPSO_PHONE_NUMBER_ID');
  return id;
}

async function enviar(payload, deviceId, etiqueta) {
  if (!KAPSO_API_KEY) throw new Error('Falta KAPSO_API_KEY');

  const res = await fetch(`${KAPSO_URL}/${numeroDeEnvio(deviceId)}/messages`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ messaging_product: 'whatsapp', ...payload })
  });

  const texto = await res.text();
  if (!res.ok) {
    throw new Error(`Kapso ${etiqueta} failed: ${res.status} ${texto}`);
  }

  let data = {};
  try { data = JSON.parse(texto); } catch { /* respuesta sin JSON */ }
  return data;
}

// Saca el wamid de la respuesta de Meta: { messages: [ { id: "wamid..." } ] }
function idDelMensaje(data) {
  return data?.messages?.[0]?.id || data?.id || null;
}

export async function sendText(phone, message, deviceId) {
  const to = normalizarTelefono(phone);

  // Igual que con Wassenger: dejamos constancia de lo que manda el bot para
  // que el eco que devuelve el webhook no se confunda con un mensaje humano.
  await markBotSentMessage(to, message);

  const data = await enviar({
    to,
    type: 'text',
    text: { body: message, preview_url: true }
  }, deviceId, 'sendText');

  const msgId = idDelMensaje(data);
  if (msgId) await markBotSentMessageId(msgId);
  return data;
}

export async function sendImage(phone, imageUrl, deviceId) {
  const to = normalizarTelefono(phone);

  await markBotSentMessage(to, imageUrl);
  await markBotSentMedia(to);

  const data = await enviar({
    to,
    type: 'image',
    image: { link: imageUrl }
  }, deviceId, 'sendImage');

  const msgId = idDelMensaje(data);
  if (msgId) await markBotSentMessageId(msgId);
  return data;
}

// La API oficial no tiene el "escribiendo..." de Wassenger.
// Lo dejamos como función vacía para no tocar las llamadas del worker.
export async function sendTyping(_phone, _deviceId) {
  return null;
}

// AVISOS A DIEGO: DESACTIVADOS A PROPÓSITO (decisión del 29/11/2026).
//
// El motivo: este aviso es un mensaje iniciado por el negocio. Si hace más de
// 24 h que Diego no ha escrito al número del bot, Meta lo bloquea y el aviso
// no llega. En vez de que falle en silencio, no lo mandamos y lo registramos.
//
// PENDIENTE antes de pasar el número real a producción: decidir el canal
// definitivo (plantilla de utilidad, email o Telegram).
export async function notifyHuman(reason, customerPhone, customerMsg, _deviceId) {
  const aviso = {
    cliente: customerPhone,
    motivo: reason,
    ultimoMensaje: String(customerMsg || '').slice(0, 200),
    cuando: new Date().toISOString(),
    destinatarioPrevisto: NOTIFICATION_PHONE
  };

  console.warn('[KAPSO] AVISO A HUMANO NO ENVIADO (avisos desactivados):', JSON.stringify(aviso));

  // Lo guardamos también en Supabase para que quede rastro consultable.
  try {
    const { log } = await import('./supabase.js');
    await log(customerPhone, 'aviso_humano_no_enviado', aviso);
  } catch (e) {
    console.error('[KAPSO] No se pudo registrar el aviso:', e.message);
  }

  return null;
}
