# Plantillas de WhatsApp — OneParty (Meta Cloud API via Kapso)

Estado: **LAS CUATRO ENVIADAS A REVISION (30/11/2026, 01:48).**

| Plantilla | Categoria | Estado |
|---|---|---|
| `formulario_seguro` | Utility | Submitted |
| `aviso_despedida` | Utility | Submitted |
| `valoracion_despedida` | **Marketing** | Submitted |
| `planning_despedida` | **Utility** | Submitted |

`planning_despedida` se **quedo en Utility**, no la recategorizaron. Ese es el
resultado directo de haber sacado los regalos y los descuentos del mensaje al dossier:
con ellos dentro habria caido en Marketing como la de la resena.

Boton URL dinamico: `https://oneparty-app.vercel.app/dossier/` + `{{1}}`, con el
`docNumber` como sufijo. Mas dos respuestas rapidas, "Sin alergias" y "Si, tenemos
alergias", agrupadas despues del boton de enlace como exige Meta. Cuando el cliente
toca una, cuenta como mensaje suyo y abre la ventana de 24 h.

Valores de ejemplo: `Juan`, `Pendiente de abonar: 150,00 EUR EN EFECTIVO (no tenemos
cambio)` y `E260237` para el sufijo del boton.

**Meta recategorizo `valoracion_despedida` a Marketing en el acto**, sin esperar a la
revision, tal y como se preveia: pedir una resena cuenta como promocion. Pasa de
0,02 $ a 0,0707 $ por mensaje (~5,70 $/mes en temporada) y respeta los opt-out de
marketing.

Detalles de la creacion: las variables son posicionales (`{{1}}`, `{{2}}`), el idioma
elegido es **Spanish (es)** generico, no `es_ES`, para que cuadre con el
`language: { code: 'es' }` que manda `lib/kapso.ts`. En el valor de ejemplo del
seguro se puso `ref=EJEMPLO` en vez de un enlace real, porque los de verdad llevan un
`securekey` dentro y los ejemplos los leen los revisores de Meta.

---

Estado original del documento:

No se pueden crear aun: en Kapso hay 0 numeros y 0 cuentas de WhatsApp (WABA). Lo
unico conectado es el Sandbox, que es una WABA compartida de Kapso
(ID 2102230076919824), no nuestra. Las plantillas cuelgan de la WABA, asi que primero
hay que conectar el numero real y luego aparece WhatsApp > Templates en el panel.

La revision de Meta tarda normalmente hasta 24 h, y las primeras aprobaciones en
cuentas nuevas pueden tardar mas. No dejarlo para el viernes antes de una despedida.

---

## Por que hacen falta

Los cuatro envios de `oneparty-app` los inicia Diego, no el cliente. Fuera de la
ventana de 24 h, Meta solo permite plantillas aprobadas. **La ventana la abre el
cliente al escribir; mandar una plantilla NO la abre.**

| Endpoint de la app | Plantilla |
|---|---|
| `app/api/enviar-horarios` | 1. `planning_despedida` |
| `app/api/enviar-seguros`  | 2. `formulario_seguro` |
| `app/api/enviar-resenas`  | 3. `valoracion_despedida` |
| `app/api/enviar-libre`    | 4. `aviso_despedida` |

---

## Decision de diseño: que va en el mensaje y que va en la pagina

El planning detallado **no cabe en una plantilla**. Limite de Meta confirmado: el
valor de una variable no puede llevar saltos de linea, tabuladores ni mas de 4
espacios seguidos (si no, el envio falla con `Param text cannot have new-line/tab
characters or more than 4 consecutive spaces`). Los bloques de actividad llevan
direccion con 📍 y enlace de mapa en lineas separadas, asi que no entran. Y una
variable por actividad tampoco vale: serian hasta 24 y Meta rechaza plantillas con
demasiados parametros respecto a la longitud.

Asi que el detalle se va al dossier web y la plantilla lleva un boton con el enlace.
**Pero no todo:** lo que no puede depender de que alguien abra un enlace se queda en
el mensaje.

**EN EL MENSAJE** (lo que no puede fallar el sabado a las 9:30)
- Punto de encuentro: Hotel Hugo Beach, Calle Cullera 10
- Hora de apertura: 9:30
- Importe pendiente, en efectivo y sin cambio
- El aviso de que es obligatorio abonarlo antes de empezar

**EN LA PAGINA** (dossier)
- Itinerario con horas, direcciones y mapa de cada sitio
- Regalos incluidos y descuentos
- Vales de copas y chupitos (Chiringuito Bahia)
- Que llevar a cada actividad

### Por que el importe se queda en el mensaje

Dudamos si la cifra podia hacer que Meta la tomara por marketing. Es al contrario: un
recordatorio de pago de una reserva ya hecha es el caso de libro de **Utility** —
misma familia que un aviso de pedido o de cita. Lo que empuja a Marketing es el
contenido promocional (descuentos, regalos, ofertas, upsell). Ademas, una plantilla
que se queda en "hola, aqui tienes tu enlace" es muy fina y generica, y esas se
rechazan mas.

### Lo que hay que SACAR del codigo actual

`MSG_PIE` en `oneparty-app/lib/config.ts` lleva hoy:

```
*Regalos incluidos*
Gynkana de pruebas para el novio
1€ dto chiringuito Bahía
1€ dto Pub Hia / Casablanca
```

Descuentos y regalos = contenido promocional. **Meta decide la categoria, no
nosotros**, y con eso dentro es muy probable que recategorice la plantilla como
Marketing: 0,0707 $ en vez de 0,02 $, exige consentimiento previo y penaliza mas la
calidad si alguien la bloquea. Ese bloque se mueve al dossier.

---

# 1. `planning_despedida`

- Categoria: **Utility**
- Idioma: Español (es)
- Sustituye a: `construirMensaje()` de `oneparty-app/lib/holded.ts`

**Cuerpo:**

```
¡Hola {{1}}! Ya queda nada para el gran día 😎

*PUNTO DE ENCUENTRO*
📍 Hotel Hugo Beach · Calle Cullera 10, Gandía
🕤 Estamos abiertos desde las 9:30

💶 {{2}}
⚠️ Recordad que el importe tiene que estar abonado ANTES de empezar la actividad. Si queda algo pendiente no se podrá realizar ningún servicio.

En el botón de abajo tenéis el planning completo, con los horarios y la ubicación de cada sitio.

🍽️ Y decidme una cosa, que así lo dejamos atado para las comidas y cenas: ¿hay alguna alergia o intolerancia en el grupo?
```

**Pie:** `ONEPARTY · Respondedme por aquí para cualquier duda`

**Botones** (los del mismo tipo tienen que ir juntos, primero el de enlace y despues
las respuestas rapidas):

1. **URL dinamico** — texto `Ver mi planning`
   base `https://TU-APP.vercel.app/dossier/` + sufijo `{{1}}`
2. **Respuesta rapida** — `Sin alergias`
3. **Respuesta rapida** — `Sí, tenemos alergias`

**Valores de ejemplo para la revision de Meta:**
- `{{1}}` → `Juan`
- `{{2}}` → `Pendiente de abonar: 150,00 € EN EFECTIVO (no tenemos cambio)`
- boton URL → `k3m9n2p`

### Por que los botones de respuesta rapida

Son la pieza clave y no es solo comodidad. En cuanto el cliente toca uno, **eso cuenta
como mensaje suyo y abre la ventana de 24 h**. A partir de ese momento se le puede
escribir libre, sin plantilla y sin coste de plantilla, durante 24 h. Convierte la
pregunta de las alergias en la llave de todo lo demas, y de paso recoges el dato de
alergias en la bandeja sin perseguir a nadie.

### Notas de implementacion

- `{{2}}` resuelve que el pendiente es condicional: **no se puede mandar una variable
  vacia**. Se manda la frase entera en la variable:
  - debe algo → `Pendiente de abonar: 150,00 € EN EFECTIVO (no tenemos cambio)`
  - no debe nada → `Ya tenéis todo abonado, no queda nada pendiente`
  El aviso ⚠️ de la linea siguiente esta redactado para que funcione en los dos casos.
- El sufijo del boton es el id del dossier. **Requiere terminar el dossier**: hoy
  `app/dossier/[id]/page.tsx` esta enchufado al mock (linea 130:
  `// Mock de momento; manana fetch(/api/dossier/${id})`).
- URL de produccion: `https://oneparty-app.vercel.app` (confirmada en Vercel).
- El dossier ya registra visitas (`/api/dossier/visto`, `/api/dossier/vistas`), asi que
  en la vista semanal se puede ver quien ha abierto su planning y perseguir solo a esos.

---

# 2. `formulario_seguro`

- Categoria: **Utility** (tramite obligatorio de un servicio ya contratado)
- Idioma: Español (es)
- Sustituye a: `MSG_SEGURO` + enlace en `app/api/enviar-seguros`

**Cuerpo:**

```
¡Hola {{1}}!

Os mando el formulario del seguro. Hay que tenerlo cumplimentado ANTES de empezar la actividad, si no no se puede realizar.

{{2}}

En cuanto lo rellenéis, avisadme por aquí 🙌
```

**Pie:** `ONEPARTY`

**Valores de ejemplo:**
- `{{1}}` → `Juan`
- `{{2}}` → el enlace del seguro de ese cliente

**COMPROBADO el 29/11/2026 en Supabase (37 registros de `op_seguros`):**

- Todos comparten **una sola base**: `https://vayatela.2byte.es/custom/vayatela/public/seguro.php`
- 37 URLs distintas, una por cliente. Largo maximo 183 caracteres.
- **El campo `enlace` NO es una URL.** Es el mensaje entero que Diego pega de Vaya Tela,
  con la URL dentro: `*FORMULARIO SEGURO / CHECKIN ONLINE* Es requisito obligatorio ...
  Gracias. https://...`

Dos consecuencias:

1. **Ya arreglado en codigo.** `app/api/enviar-seguros/route.ts` tiene ahora `soloUrl()`,
   que saca la URL del texto. Sin eso, la variable `{{2}}` llevaria el mensaje completo y
   el cliente leeria la instruccion dos veces: una del cuerpo de la plantilla y otra del
   texto pegado.
2. **Mejor la URL en la variable que en un boton**, aunque la base sea comun. El boton URL
   solo acepta un **sufijo**, y aqui el sufijo seria toda la query string, que lleva un
   parametro `securekey` con un hash bcrypt (caracteres `$`, `/` y `.`). Eso es justo lo
   que se rompe en silencio. En una variable de cuerpo no hay esa restriccion y funciona
   ya.

   ⚠️ Ese `securekey` es una credencial por cliente: no pegarlo en chats, documentos
   ni capturas.

**⚠️ Defecto heredado, sin tocar:** el camino viejo de Wassenger sigue mandando
`MSG_SEGURO` + el blob entero, asi que hoy el cliente lee la instruccion dos veces. No lo
he cambiado porque Wassenger esta apagado y queria dejar ese camino intacto. Si se quiere
arreglar, es cambiar `s.enlace` por `url` en la linea del texto plano.

---

# 3. `valoracion_despedida`

- Categoria: pedirla como **Utility**, pero contar con que Meta la pase a **Marketing**
- Idioma: Español (es)
- Sustituye a: `mensajeResena()` en `app/api/enviar-resenas`

**Cuerpo:**

```
¡Hola {{1}}! 🎉 ¿Qué tal la resaca? 😄

Espero que lo pasarais genial. Si nos dejáis una reseña nos ayudáis muchísimo, y si mencionáis a Diego entra en el ranking de los mejores del equipo este mes 🙌
```

**Pie:** `ONEPARTY`

**Boton URL estatico** (sin variable) — texto `Dejar mi reseña` →
`https://share.google/09JvgHzgO5yYOSKLi`

**Valores de ejemplo:** `{{1}}` → `Juan`

**Coste si Meta la pasa a Marketing:** 0,0707 $ por mensaje. Con ~80 despedidas al mes
en temporada, ~5,70 $/mes. Es la mas cara de las cuatro. Al ser Marketing respeta los
opt-out: quien se da de baja de marketing deja de recibirla.

---

# 4. `aviso_despedida`

- Categoria: **Utility**
- Idioma: Español (es)
- Sustituye a: `app/api/enviar-libre`

Un texto arbitrario escrito en el momento **no se puede convertir en plantilla**, por
definicion: la plantilla hay que aprobarla antes. Esta es la solucion: andamio fijo
aprobado y una variable para el aviso concreto.

**Cuerpo:**

```
¡Hola {{1}}!

Te escribo sobre vuestra despedida:

{{2}}

Si tienes cualquier duda, respóndeme por aquí 🙌
```

**Pie:** `ONEPARTY`

**Valores de ejemplo:**
- `{{1}}` → `Juan`
- `{{2}}` → `El barco sale a las 14:00 en vez de a las 12:30, hemos tenido que cambiar el horario por el viento.`

(Sin variable de fecha: `app/api/enviar-libre` solo recibe los clientes marcados y el
texto, no la fecha de cada despedida. Meterla obligaria a consultar Holded otra vez
solo para eso.)

**Limites:**
- `{{2}}` en **una sola linea**. Ya esta resuelto en codigo: `limpiarVariable()` de
  `oneparty-app/lib/kapso.ts` aplana los saltos antes de enviar, y el endpoint avisa en
  la respuesta cuando lo ha hecho.
- El contenido tiene que ser informativo, no promocional, o deja de ser Utility.

**Alternativa mejor cuando se pueda:** que la app compruebe si el cliente ha escrito en
las ultimas 24 h (el dato esta en Supabase `conversations`) y en ese caso mande texto
libre de verdad, sin plantilla y sin limite de formato. La plantilla queda solo para
los que estan fuera de ventana.

---

## Reglas de Meta a tener presentes

- Nombre de plantilla: solo minusculas, numeros y guiones bajos.
- El **cuerpo** puede llevar saltos de linea. **Las variables, no.** Ni tabuladores ni
  mas de 4 espacios seguidos.
- No puede empezar ni terminar con una variable.
- No se pueden mandar variables vacias.
- Pocas variables en relacion al texto, o Meta la rechaza.
- Cuerpo: 1024 caracteres. Pie: 60. Cabecera de texto: 60.
- Botones: hasta 2 de URL y hasta 3 de respuesta rapida, y **los del mismo tipo tienen
  que ir agrupados**, no intercalados. (Casi todas las fuentes coinciden; un par dicen
  que no se pueden mezclar. Si el panel de Kapso no deja, es por eso: entonces van dos
  plantillas o se renuncia a las respuestas rapidas.)
- **La categoria la decide Meta.** Todo lo que suene a promocion empuja a Marketing.
- Estados: PENDING → APPROVED / REJECTED / DISABLED.

---

## La app: PORTADA A KAPSO (29/11/2026)

Ya esta hecho. La app puede enviar por Kapso, pero **sigue en Wassenger por defecto**:
el cambio se hace con una variable de entorno, no desplegando.

### Lo que se ha creado

- **`oneparty-app/lib/kapso.ts`** (nuevo) - capa de envio por el proxy Meta de Kapso.
  - `enviarTextoKapso()` - texto libre. Solo vale dentro de la ventana de 24 h.
  - `enviarPlantillaKapso()` - plantilla aprobada, con variables de cuerpo y sufijo de
    boton URL.
  - `limpiarVariable()` - aplana saltos de linea, tabuladores y espacios multiples, que
    Meta rechaza en las variables (error 132007). Tambien corta el envio con un mensaje
    claro si una variable sale vacia, porque Meta tampoco las acepta.
  - `normalizarTelefonoKapso()` - deja solo digitos, sin `+` ni `@c.us`.
  - `PLANTILLAS` - los cuatro nombres de plantilla en un solo sitio.
- **`oneparty-app/lib/mensajeria.ts`** (nuevo) - conmutador.
  - `enviarTexto(telefono, mensaje)`
  - `enviarPlantilla(telefono, plantilla, vars, textoPlano)` - con Kapso manda la
    plantilla; con Wassenger manda `textoPlano`, que es el mensaje de siempre. Asi los
    endpoints se escribieron una vez y funcionan con los dos proveedores.
- **Los cuatro endpoints** pasan a usar `enviarPlantilla()` del conmutador. Ninguno
  importa ya `enviarWassenger` directamente.
- **`oneparty-app/lib/api.ts` NO se ha tocado.** `enviarWassenger()` sigue ahi igual,
  ahora solo la llama `mensajeria.ts`. Rollback trivial.

Comprobado: `npx tsc --noEmit` pasa sin errores.

### Variables de entorno (proyecto de Vercel de la APP, no el del bot)

| Variable | Valor |
|---|---|
| `MENSAJERIA` | `kapso` para cambiar. Sin definir o cualquier otro valor = Wassenger |
| `KAPSO_API_KEY` | la misma que el bot |
| `KAPSO_PHONE_NUMBER_ID` | el del numero real, cuando este conectado |
| `KAPSO_API_BASE_URL` | opcional, solo si cambia la version de la API |

Son dos proyectos de Vercel distintos: ponerlas tambien aqui, no solo en el del bot.

### Rollback

Quitar `MENSAJERIA` (o ponerla a `wassenger`) y volver a desplegar. No hay que revertir
codigo.

### ⚠️ Lo que TODAVIA no funciona

Portar la app no la arregla sola. Para que los cuatro envios funcionen de verdad hace
falta, en este orden:

1. Conectar el numero real en Kapso (hoy: 0 numeros, 0 WABA).
2. Crear y que Meta apruebe las cuatro plantillas de este documento. **Si se pone
   `MENSAJERIA=kapso` antes de tenerlas aprobadas, los envios fallaran**, porque la
   plantilla no existe.
3. Terminar el dossier, que es lo unico que bloquea la plantilla 1: el boton manda al
   `docNumber` y hoy la pagina esta enchufada al mock.

Mientras tanto, con Wassenger desactivado y sin numero, los cuatro envios siguen
caidos. Es un problema de numero, no de codigo.

---

## Orden de trabajo

- [x] **Portar la app a Kapso.** Hecho el 29/11/2026. `lib/kapso.ts` + `lib/mensajeria.ts`
      + los cuatro endpoints. Sigue en Wassenger por defecto.
- [ ] **1. Conectar el numero real** por coexistencia (Connected numbers → Connect new
      number → **WhatsApp Business App**, nunca la opcion dedicada). Bloquea todo lo demas.
- [ ] **2. Aprobar el nombre para mostrar.**
- [x] **3. Mirar si los enlaces de `op_seguros` comparten base.** Hecho: una sola base,
      pero va en la variable `{{2}}`, no en boton. Y `soloUrl()` ya extrae la URL del blob.
- [ ] **4. Crear y mandar a revision las plantillas 2, 3 y 4.** No dependen del dossier,
      asi que pueden ir cogiendo la revision de Meta mientras se hace el resto.
- [x] **5. Sacar los regalos y descuentos de `MSG_PIE`.** Ya no llegan a la plantilla: el
      cuerpo es fijo en Meta y `MSG_PIE` solo alimenta el texto de Wassenger. Exportados
      como `REGALOS_INCLUIDOS` y `VALES_COPAS` en `oneparty-app/lib/config.ts`, y **ya se
      pintan en el dossier** (seccion 03). No quedan en el aire.
- [x] **6. Terminar el dossier.** Hecho el 30/11/2026. Creada `app/api/dossier/[id]/route.ts`
      (lee de Holded + las horas guardadas en Supabase, indexada por `docNumber`), borrado
      el mock y la pagina ya pide datos reales. Los regalos y los vales se pintan en la
      seccion 03. El aspecto es provisional: reutiliza estilos que ya existian, Fable
      puede rehacerlo.
- [ ] **7. Crear y mandar a revision la plantilla 1.**
- [ ] **8. Poner las variables de entorno de Kapso** en el proyecto de Vercel de la APP.
- [ ] **9. Poner `MENSAJERIA=kapso`.** Esto al final: antes de que las plantillas esten
      aprobadas, los envios fallan.
