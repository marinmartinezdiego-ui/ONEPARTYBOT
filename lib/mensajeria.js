// Interruptor de proveedor de WhatsApp.
//
// El resto del bot importa SIEMPRE de aquí y no sabe con quién está hablando.
// Para cambiar de proveedor se toca una sola variable de entorno en Vercel:
//
//   MENSAJERIA=wassenger   -> el de siempre (valor por defecto)
//   MENSAJERIA=kapso       -> la API oficial de WhatsApp vía Kapso
//
// Si la variable no existe, se usa Wassenger. Es decir: subir este código
// sin tocar nada en Vercel no cambia absolutamente nada del comportamiento.

const PROVEEDOR = (process.env.MENSAJERIA || 'wassenger').toLowerCase();

const modulo = PROVEEDOR === 'kapso'
  ? await import('./kapso.js')
  : await import('./wassenger.js');

export const proveedorActivo = PROVEEDOR;

export const sendText = modulo.sendText;
export const sendImage = modulo.sendImage;
export const sendTyping = modulo.sendTyping;
export const notifyHuman = modulo.notifyHuman;
