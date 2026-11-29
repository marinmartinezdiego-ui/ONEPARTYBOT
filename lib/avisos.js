// Avisos internos para Diego por Telegram.
//
// Se usa cuando el bot necesita que entre una persona: el cliente ha subido
// un comprobante, hay un lío con una reserva, etc. Antes esto iba por
// WhatsApp, pero con la API oficial Meta bloquea los mensajes que inicia el
// negocio si han pasado más de 24 h. Telegram no tiene esa limitación.
//
// Variables de entorno:
//   TELEGRAM_BOT_TOKEN  -> el token que da @BotFather
//   TELEGRAM_CHAT_ID    -> el chat donde caen los avisos
//
// REGLA: esto NUNCA debe tumbar al bot. Si el aviso falla, se registra y
// se sigue. Un aviso perdido es malo; un bot caído es peor.

const TELEGRAM_API = 'https://api.telegram.org';
const TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const CHAT_ID = process.env.TELEGRAM_CHAT_ID;

export function telegramConfigurado() {
  return Boolean(TOKEN && CHAT_ID);
}

// Devuelve true si se mandó, false si no. No lanza excepciones nunca.
export async function avisarTelegram(texto) {
  if (!telegramConfigurado()) {
    console.warn('[AVISOS] Telegram sin configurar (falta TELEGRAM_BOT_TOKEN o TELEGRAM_CHAT_ID)');
    return false;
  }

  try {
    const res = await fetch(`${TELEGRAM_API}/bot${TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // Sin parse_mode a propósito: los mensajes de los clientes traen
      // guiones bajos, asteriscos y acentos que romperían el Markdown y
      // harían que Telegram devolviera un 400.
      body: JSON.stringify({
        chat_id: CHAT_ID,
        text: texto,
        disable_web_page_preview: true
      }),
      signal: AbortSignal.timeout(8000)
    });

    if (!res.ok) {
      const detalle = await res.text();
      console.error(`[AVISOS] Telegram respondió ${res.status}: ${detalle.slice(0, 300)}`);
      return false;
    }

    return true;
  } catch (e) {
    console.error('[AVISOS] No se pudo mandar el aviso por Telegram:', e.message);
    return false;
  }
}
