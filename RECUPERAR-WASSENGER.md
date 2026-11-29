# Como volver a Wassenger

Desconectado el 30/11/2026. Esto es el plan de vuelta atras por si Kapso da
problemas. Guardalo: sin esto, recuperar Wassenger es a ciegas.

---

## Que se desconecto exactamente

**Solo una cosa:** se borro la variable `WASSENGER_API_KEY` del proyecto de Vercel
del **bot** (`onepartybot`).

Era una variable muerta: el bot ya envia por Kapso desde el 29/11/2026
(`MENSAJERIA=kapso`), y `lib/wassenger.js` se carga con un `import()` dinamico que
con Kapso activo no llega a ejecutarse nunca. Por eso borrarla no rompe nada.

**Lo que NO se ha tocado, y sigue funcionando:**

| Cosa | Estado |
|---|---|
| `ONEPARTYBOT CHATBOT/lib/wassenger.js` | Intacto, en el repo |
| `oneparty-app/lib/api.ts` → `enviarWassenger()` | Intacta |
| `WASSENGER_API_KEY` y `WASSENGER_DEVICE` en el proyecto de la **app** | Siguen puestas |
| `oneparty-app/.env.local` (local, gitignored) | Tiene las dos, intactas |
| La cuenta de Wassenger | NO dada de baja |

O sea: el codigo de Wassenger sigue entero en los dos proyectos. Lo unico que falta
es una variable en un sitio.

---

## Donde esta la clave

En `oneparty-app/.env.local`, en el PC de Diego. Ese fichero esta en `.gitignore`,
asi que no esta en GitHub: existe solo en local y en las copias de seguridad.

- `WASSENGER_API_KEY` — 81 caracteres
- `WASSENGER_DEVICE` — 24 caracteres

Si ese fichero se pierde, la clave se saca del panel de Wassenger
(https://app.wassenger.com), en la seccion de API keys, generando una nueva.

⚠️ Borrarla de Vercel **no la desactiva en Wassenger**: la clave sigue siendo valida
en su origen. Lo dice el propio dialogo de Vercel al borrar. Si alguna vez se quiere
invalidar de verdad, hay que revocarla desde el panel de Wassenger.

---

## Recuperar el BOT (volver a Wassenger)

1. Volver a crear la variable en Vercel → proyecto `onepartybot` → Settings →
   Environment Variables → Create New:
   - Key: `WASSENGER_API_KEY`
   - Value: el de `oneparty-app/.env.local`
   - Environments: **Production y Preview** (asi estaba)
2. Cambiar `MENSAJERIA` de `kapso` a `wassenger` (o borrar la variable: el valor por
   defecto en el codigo ya es `wassenger`).
3. Redesplegar.
4. Volver a apuntar el webhook de WhatsApp a Wassenger en su panel, en vez de a
   `https://onepartybot.vercel.app/api/webhook-kapso`.

El paso 4 es el que se olvida. Sin el, el bot envia por Wassenger pero no recibe nada.

## Recuperar la APP

No hay nada que recuperar: la app nunca se desconecto. Sigue en Wassenger por
defecto, porque `lib/mensajeria.ts` usa `wassenger` cuando `MENSAJERIA` no esta
definida, y en ese proyecto no lo esta.

Para pasar la app a Kapso (cuando haya numero y plantillas aprobadas) hay que
**añadir** en el proyecto `oneparty-app`:
`MENSAJERIA=kapso`, `KAPSO_API_KEY`, `KAPSO_PHONE_NUMBER_ID`.

---

## Si algun dia se quiere quitar Wassenger del todo

Esto NO se ha hecho, y conviene no hacerlo hasta que Kapso lleve una temporada
entera funcionando. Seria:

1. Borrar `WASSENGER_API_KEY` y `WASSENGER_DEVICE` del proyecto `oneparty-app`.
2. Quitar `enviarWassenger()` de `oneparty-app/lib/api.ts` y el fallback de
   `enviarPlantilla()` y `enviarTexto()` en `lib/mensajeria.ts`.
3. Borrar `ONEPARTYBOT CHATBOT/lib/wassenger.js` y su rama en `lib/mensajeria.js`.
4. Dar de baja la suscripcion en el panel de Wassenger. **Esto es lo unico que ahorra
   los 49 €/mes**; todo lo anterior son cambios tecnicos que no tocan la factura.

Ojo con el orden: mientras las plantillas de WhatsApp no esten aprobadas, quitar el
camino de Wassenger deja los cuatro envios de la app sin ninguna salida.
