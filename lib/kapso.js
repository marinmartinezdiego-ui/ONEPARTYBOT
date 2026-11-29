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

// AVISOS A DIEGO: van por Telegram.
//
// Por WhatsApp no se puede: es un mensaje iniciado por el negocio y Meta lo
// bloquea si hace mas de 24 h que Diego no escribio al numero del bot.
// Telegram no tiene esa limitacion.
//
// Si Telegram falla o no esta configurado, el aviso queda registrado en los
// logs y en Supabase. Nunca se lanza una excepcion: un aviso perdido es malo,
// un bot caido es peor.
export async function notifyHuman(reason, customerPhone, customerMsg, _deviceId) {
  const cuando = new Date().toLocaleString('es-ES', { timeZone: 'Europe/Madrid' });

  const texto =
    'ONEPARTY BOT - Aviso\n\n' +
    'Cliente: ' + customerPhone + '\n' +
    'Hora: ' + cuando + '\n\n' +
    'Motivo: ' + reason + '\n\n' +
    'Ultimo mensaje del cliente:\n"' + String(customerMsg || '').slice(0, 500) + '"\n\n' +
    'El bot ha pausado la conversacion. Responde tu directamente por WhatsApp.\n\n' +
    'Si es el recibo de la transferencia y esta todo bien, escribe al numero\n' +
    'del bot desde tu movil:  confirmar ' + customerPhone;

  const { avisarTelegram } = await import('./avisos.js');
  const enviado = await avisarTelegram(texto);

  // Dejamos rastro pase lo que pase.
  try {
    const { log } = await import('./supabase.js');
    await log(customerPhone, enviado ? 'aviso_humano_enviado' : 'aviso_humano_fallido', {
      motivo: reason,
      ultimoMensaje: String(customerMsg || '').slice(0, 200),
      canal: 'telegram'
    });
  } catch (e) {
    console.error('[KAPSO] No se pudo registrar el aviso:', e.message);
  }

  if (!enviado) {
    console.warn('[KAPSO] AVISO NO ENTREGADO:', JSON.stringify({ customerPhone, reason }));
  }

  return enviado;
}
