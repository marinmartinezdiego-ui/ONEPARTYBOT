// Webhook de Kapso (API oficial de WhatsApp).
//
// NO duplica la lógica del bot. Lo único que hace es traducir el formato de
// Kapso al formato que ya entendía el webhook de Wassenger y llamar a la
// misma función de siempre (processWebhook en api/webhook.js). Así pausas,
// comandos, cola y filtros siguen funcionando igual sin tocarlos.
//
// Variables de entorno:
//   KAPSO_WEBHOOK_SECRET  -> opcional. Si está, se valida la firma.
//   BOT_PAUSED=true       -> interruptor general, igual que en el otro webhook.
//
// Docs del formato: https://docs.kapso.ai/docs/platform/webhooks/message-events

import crypto from 'node:crypto';
import { processWebhook } from './webhook.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Interruptor general. Respondemos 200 para que Kapso no reintente.
  if (process.env.BOT_PAUSED === 'true') {
    return res.status(200).json({ ok: true, paused: true });
  }

  if (!verificarFirma(req)) {
    return res.status(401).json({ error: 'Invalid signature' });
  }

  const evento = req.headers['x-webhook-event'] || '';

  try {
    for (const payload of desempaquetar(req.body)) {
      const traducido = traducir(evento, payload);
      if (traducido) await processWebhook(traducido);
    }
  } catch (err) {
    console.error('[KAPSO] Error en webhook:', err);
  }

  // Siempre 200: si devolvemos error, Kapso reintenta y acabamos duplicando.
  return res.status(200).json({ ok: true });
}

// Kapso puede mandar los eventos de uno en uno o en lote (cabecera
// X-Webhook-Batch). Aceptamos las dos formas sin romper.
function desempaquetar(body) {
  if (!body) return [];
  if (Array.isArray(body)) return body;
  if (Array.isArray(body.events)) return body.events;
  if (Array.isArray(body.payloads)) return body.payloads;
  if (Array.isArray(body.messages) && !body.message) return body.messages;
  return [body];
}

function verificarFirma(req) {
  const secret = process.env.KAPSO_WEBHOOK_SECRET;
  if (!secret) return true; // No configurado -> no validamos

  const firma = req.headers['x-webhook-signature'];
  if (!firma) return false;

  const raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
  const esperada = crypto.createHmac('sha256', secret).update(raw).digest('hex');

  const a = Buffer.from(String(firma).replace(/^sha256=/, ''));
  const b = Buffer.from(esperada);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

// ---------------------------------------------------------------------------
// Traducción Kapso -> formato Wassenger
// ---------------------------------------------------------------------------

function traducir(evento, payload) {
  const message = payload?.message;
  if (!message) return null;

  const phoneNumberId = payload.phone_number_id
    || payload.conversation?.phone_number_id
    || null;

  if (evento === 'whatsapp.message.received') {
    return {
      event: 'message:in:new',
      device: { id: phoneNumberId },
      data: datosEntrada(message, payload)
    };
  }

  if (evento === 'whatsapp.message.sent') {
    const origen = message.kapso?.origin;

    // Solo nos interesan los mensajes que Diego escribe A MANO desde la app
    // de WhatsApp Business del móvil: esos son los que pausan el bot 2 horas.
    // Los que salen de la propia API (origin: cloud_api) son del bot y hay
    // que ignorarlos, o el bot se pausaría a sí mismo.
    if (origen !== 'business_app') return null;

    return {
      event: 'message:out:new',
      device: { id: phoneNumberId },
      data: datosSalida(message, payload)
    };
  }

  // delivered, read, failed, conversation.*, etc. no los necesitamos.
  return null;
}

function datosEntrada(message, payload) {
  const tipo = normalizarTipo(message.type);
  return {
    id: message.id,
    from: message.from || payload.conversation?.phone_number || '',
    fromMe: false,
    type: tipo,
    body: textoDelMensaje(message),
    caption: captionDelMensaje(message),
    deviceId: payload.phone_number_id || null
  };
}

function datosSalida(message, payload) {
  const tipo = normalizarTipo(message.type);
  return {
    id: message.id,
    to: message.to || payload.conversation?.phone_number || '',
    fromMe: true,
    type: tipo,
    body: textoDelMensaje(message),
    caption: captionDelMensaje(message),
    // sourceType distinto de 'api' para que el webhook lo trate como humano.
    sourceType: 'app',
    deviceId: payload.phone_number_id || null
  };
}

// Los tipos de Meta casi coinciden con los de Wassenger. Solo hay que
// ajustar un par de nombres para que encajen con las listas que ya existen
// en api/webhook.js.
function normalizarTipo(tipo) {
  if (!tipo) return 'chat';
  if (tipo === 'text') return 'text';
  if (tipo === 'contacts') return 'contact';
  return tipo;
}

function textoDelMensaje(message) {
  if (message.text?.body) return message.text.body;

  // Respuestas a botones y listas: nos quedamos con lo que vio el cliente.
  if (message.interactive?.button_reply?.title) return message.interactive.button_reply.title;
  if (message.interactive?.list_reply?.title) return message.interactive.list_reply.title;
  if (message.button?.text) return message.button.text;

  // Kapso deja una representación en texto del mensaje, sea del tipo que sea.
  if (message.kapso?.content) return message.kapso.content;

  // Para media, el pie de foto hace de texto.
  return captionDelMensaje(message) || '';
}

function captionDelMensaje(message) {
  return message.image?.caption
    || message.video?.caption
    || message.document?.caption
    || message.audio?.caption
    || '';
}

export const config = {
  maxDuration: 30
};
