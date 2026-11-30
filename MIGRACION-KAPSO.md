# Migracion del bot de Wassenger a Kapso (API oficial de WhatsApp)

Fecha: 29/11/2026

## Estado: funcionando en sandbox

El bot responde de punta a punta por la API oficial: mensaje del cliente ->
Kapso -> webhook -> Vercel -> bot -> respuesta -> WhatsApp.

## Que se monto

| Pieza | Valor |
|---|---|
| Cuenta de Facebook duena | OneParty Despedidas |
| Proyecto Kapso | OneParty (plan Free) |
| Numero de pruebas | Sandbox, phone_number_id `597907523413541` |
| Webhook | `https://onepartybot.vercel.app/api/webhook-kapso` |
| Eventos suscritos | `whatsapp.message.received`, `whatsapp.message.sent` |

## Codigo

Ficheros nuevos:
- `lib/kapso.js` - envio por la API oficial. Mismas 4 funciones que wassenger.js
- `lib/mensajeria.js` - interruptor de proveedor
- `api/webhook-kapso.js` - traduce el formato Kapso al de Wassenger

Ficheros retocados (3 lineas):
- `api/webhook.js` - `processWebhook` exportado + envio via mensajeria
- `api/worker.js` - importa de mensajeria
- `vercel.json` - registra la funcion nueva

**No se toco nada de la logica del bot**: prompt, precios, packs, pausas,
comandos, cola, filtros. Todo sigue igual.

### El interruptor

Variable `MENSAJERIA` en Vercel:
- `wassenger` o sin definir -> el de siempre
- `kapso` -> API oficial

Volver atras = cambiar esa variable. 30 segundos.

### Copia de seguridad

`copias-seguridad/ONEPARTYBOT-CHATBOT-2026-11-29-1237.tar.gz`
Ademas el commit anterior a la migracion es `b372dc3`.

## Variables en Vercel

| Variable | Valor actual | Ojo |
|---|---|---|
| `MENSAJERIA` | kapso | |
| `KAPSO_API_KEY` | (la clave) | |
| `KAPSO_PHONE_NUMBER_ID` | 597907523413541 | es el del SANDBOX |
| `NOTIFICATION_PHONE` | el movil de Diego | OK, devuelto el 29/11/2026 |
| `BOT_PAUSED` | false | |

---

# PENDIENTE antes de pasar el numero real

## 1. Los avisos a Diego - RESUELTO (29/11/2026)

Van por Telegram, al chat privado de Diego con el bot @ONEPARTY_bot.
Probado y funcionando.

- `lib/avisos.js` hace el envio. Nunca lanza excepcion: si Telegram falla,
  el bot sigue y queda registro en los logs y en Supabase
  (`aviso_humano_enviado` / `aviso_humano_fallido`).
- Variables: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` (5117472730).
- No se uso WhatsApp porque Meta bloquea los mensajes iniciados por el
  negocio pasadas 24 h desde el ultimo mensaje del destinatario.

Nota: si algun dia hace falta que lo vea mas gente (Monica, por ejemplo),
se crea un grupo de Telegram, se mete al bot y se cambia `TELEGRAM_CHAT_ID`
por el del grupo. No hay que tocar codigo.

## 2. Devolver `NOTIFICATION_PHONE` — HECHO (29/11/2026)

Durante las pruebas estuvo en un valor temporal para poder probar desde el
movil de Diego. Ya esta devuelto a su numero, confirmado por el el 30/11/2026.
En Vercel figura como variable sensible, asi que el panel no muestra el valor:
si alguna vez hay dudas, se comprueba mandando un `confirmar <telefono>` y
viendo si responde.

## 3. Conectar el numero real (coexistencia) — HECHO (30/11/2026, 01:20)

Conectado por coexistencia. Diego escaneo el QR y confirmo que la app del movil
sigue funcionando con sus chats, asi que es coexistencia de verdad y no un alta
dedicada.

| Dato | Valor |
|---|---|
| Numero | Oneparty Gandia Despedidas, +34 609 20 20 45 |
| **KAPSO_PHONE_NUMBER_ID** | **805558799302458** |
| WABA ID | 1250788733169505 |
| Cartera empresarial | OneParty Despedidas (creada esa noche) |
| Cuenta de Facebook | planeospain@gmail.com |

### Lo que costo llegar aqui (por si hay que repetirlo)

1. **La IA de Meta bloqueaba la conexion.** Error `3441060`: "This number is
   connected to Meta Business Agent". Se arregla en el movil, WhatsApp Business ->
   Meta Business Agent -> Response settings -> Disconnect AI, y quitando tambien las
   etiquetas automaticas en Herramientas -> Etiquetas. Luego esperar unos minutos.
   **Consecuencia real: la IA de Meta ya no contesta sola en ese numero.**
2. **No existia cartera empresarial.** La cuenta `planeospain@gmail.com` no tenia
   ninguna; lo que Diego creo en verano estaba en otra cuenta (se entra por telefono,
   no por correo) y estaba vacia. Se creo la cartera nueva desde el propio asistente.
3. **El campo de sitio web es OBLIGATORIO y Meta no podia abrir la web.**
   `despedidasolterogandia.com` funciona en un navegador normal, pero bloquea el
   acceso automatizado (no se puede leer su robots.txt), asi que el comprobador de
   Meta la rechaza. **PENDIENTE: permitir el rastreador de Meta en el hosting y poner
   la web buena en la configuracion del negocio.** Tambien cuenta en contra cuando
   Meta revise el nombre para mostrar.
4. El asistente de Meta ya **no** ofrece elegir "coexistencia" antes: se escribe el
   numero, Meta detecta que esta activo en la app, muestra el perfil y pide el QR.

### ⚠️ Siguiente bloqueo: "Payment issue"

Kapso marca el numero con estado **Payment issue**. Meta exige un metodo de pago en
la cuenta de WhatsApp Business antes de dejar enviar por la API, aunque el consumo
entre en la parte gratuita (1.000 mensajes de servicio al mes). Hay que ponerlo en el
panel de Meta, no en Kapso.

## 3b. Lo que queda despues



Desde Kapso: Connected numbers -> Connect new number -> **WhatsApp Business
App** (NO la opcion de numero dedicado, que hace perder la app del movil).
Luego confirmar desde el movil: Ajustes -> Cuenta -> Plataforma Empresarial.

Al conectar se pierden: listas de difusion, mensajes de ausencia, respuestas
rapidas, etiquetas (por API), mensajes temporales. Los chats 1 a 1 siguen
funcionando y se sincronizan con el bot.

Despues hay que cambiar `KAPSO_PHONE_NUMBER_ID` al del numero real y apuntar
el webhook de ese numero.

## 4. Verificar la pausa de 2 horas

Cuando Diego contesta a mano desde el movil, el bot debe pausarse 2 h. Eso
depende de que Kapso mande el evento con `message.kapso.origin: "business_app"`.
El codigo ya lo contempla, pero la documentacion de Kapso no confirma en que
evento llega: **hay que comprobarlo en vivo** con el numero real. En sandbox
no se puede probar porque no hay coexistencia.

## 5. Plan de pago

El Free son 2.000 mensajes/mes y 1 numero. Para produccion hace falta el Pro
(25 $/mes, 100.000 mensajes). Meta cobra aparte por mensaje.

## 6. Cosmetico

El "escribiendo..." se quito: la API oficial no tiene el equivalente de
Wassenger. `sendTyping` existe pero no hace nada.

---

# Mejoras pendientes del BOT (no de la migracion)

Cosas detectadas durante las pruebas que ya pasaban antes de migrar. No son
fallos de Kapso ni del traspaso, son comportamiento del prompt.

## El bot asume que toda foto es un comprobante de pago — ARREGLADO 30/11/2026

Prueba del 29/11/2026 15:27: se le mando una imagen cualquiera y el bot
llamo directamente a `enviar_datos_pago` (15 personas, sin alojamiento),
sin preguntar y sin escalar.

El problema: una foto puede ser un DNI, una captura de una conversacion,
una foto del grupo o cualquier cosa. Responder con los datos bancarios a
ciegas queda raro y puede confundir al cliente.

Donde mirar: `lib/prompt.js` y el texto sintetico que genera
`api/webhook.js` cuando llega media (busca `syntheticMediaText`). Ese texto
ya avisa de que "normalmente es el FORMULARIO completado, un comprobante de
pago, o una foto que necesita revision humana", pero el bot se queda con la
primera opcion.

Idea: que ante una imagen pregunte que es antes de actuar, o que escale en
vez de asumir.

### Causa

No era el texto sintetico solamente: habia dos reglas del prompt peleandose.

- `lib/prompt.js` linea ~146: cualquier archivo → `avisar_humano` SIEMPRE.
- `lib/prompt.js` **Paso 8 - Datos de pago**: "Cuando manden la imagen del formulario
  → llama a enviar_datos_pago".

El Paso 8 esta dentro del flujo principal de venta (Paso 1..9), asi que pesaba mas que
una vinyeta en una lista de casos. Y como el bot no ve la imagen, no podia distinguir
el formulario de una foto cualquiera. Encima el texto sintetico le sugeria la respuesta:
decia "normalmente es el FORMULARIO completado, un comprobante de pago...".

### Que se ha cambiado

1. **`api/webhook.js`** — el texto sintetico ya no adivina. Ahora dice solo
   `[ARCHIVO RECIBIDO DEL CLIENTE — tipo: IMAGEN. NO puedes verlo y NO sabes que
   contiene.]`, mas el caption si lo hay.
2. **`lib/prompt.js`, Paso 8** — pasa a decidir por contexto en vez de por "ha llegado
   una imagen":
   - Si YA se mando el formulario y se estaba esperando → datos de pago (el camino de
     venta normal no se rompe).
   - Si el cliente DICE que es ("te mando el formulario") → se le cree.
   - En cualquier otro caso → pregunta en una linea "¿esto es el formulario o es otra
     cosa?" y, si no queda claro, avisa a un humano.
3. **`lib/prompt.js`, linea de archivos** — reescrita para que ceda ante el Paso 8 en vez
   de contradecirlo.

Comprobado con `node --check` en los dos ficheros. **Falta probarlo en vivo**: mandar una
foto cualquiera y ver que pregunta en vez de soltar el IBAN.
