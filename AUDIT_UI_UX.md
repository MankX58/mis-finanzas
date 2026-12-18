# Auditoría de Mis Finanzas: diseño, privacidad y rendimiento

Fase 1, diagnóstico. No se cambió código de la app. Fecha: 18 de diciembre de 2026.

**Cómo se hizo**
- Dos revisiones independientes:
  - **A, diseño:** heurísticas de Nielsen, carga mental y recorrido por tipos de persona.
  - **B, medición automática:** detector de patrones, contraste, áreas táctiles, desbordes y cifras.
- Una revisión propia del código: privacidad, seguridad, rendimiento y textos legales.
- Todo sobre la app real con datos de ejemplo (`dev/demo.html`), en celular (375 px) y PC (1366 a 1440 px), sin aceleración por GPU.
- Skills aplicadas: impeccable (audit y critique), frontend-design, ui-ux-pro-max, vercel-react-best-practices y web-design-guidelines.

---

## 0. Antes de empezar: tres puntos del pedido que choco con decisiones ya tomadas

1. **Google Play.** El pedido habla de publicar en Google Play. El 9 de diciembre de 2026 se decidió que la app sigue como web/PWA y no va a Play Store por ahora.
   - Este plan mantiene el comportamiento de app móvil: barra abajo, «+», el botón Atrás cierra paneles.
   - No incluye empaquetarla para Play Store. Si cambiaste de idea, dímelo.
2. **«Identidad visual desde cero».** Ya existe un sistema de marca aprobado (diciembre de 2026). Una crítica independiente lo dio por bueno, justamente porque las piezas dejaron de parecer hechas por IA:
   - Un solo negro cálido, #1b1305. Papel #f5f2ea.
   - Latón #e8b04b para lo gastado o lo tuyo. Violeta #9085e9 solo para la plata de otros.
   - Rótulos escritos como frases. El logo «Corte».

   El problema real es que **la app todavía no usa ese sistema**: tiene negros fríos y verde y coral. Tirarlo y empezar de cero sería perder lo que ya funciona. Propongo llevar la app, por fin, al sistema aprobado y terminarlo (sección 3).
3. **«Notas/Faltas» no existe en esta app.** Parece venir de otra plantilla. Lo equivalente aquí son las secciones fusionadas Planes (Ahorros y Deudas) y Te deben (Gastos, Tarjeta y Total).

**Otros límites honestos:**
- El proyecto no tiene TypeScript ni linter. En la Fase 2 «typecheck y linter» no existen. Se verifica con la compilación de producción, el chequeo de cálculos (`scripts/check-finance.mjs`) y pruebas en el navegador.
- La redacción legal la debe revisar una persona. Yo puedo dejarla clara y alineada con lo que la app hace de verdad, pero no soy abogado.

---

## 1. Puntaje

**Auditoría técnica: 14 de 20 (Buena)**

| # | Dimensión | Nota | Hallazgo principal |
|---|---|---|---|
| 1 | Accesibilidad | 3 | Los títulos saltan de h1 a h3 en todas las vistas. Hay 4 textos con contraste bajo 4.5:1. El botón «Ver» del login mide 36 px de alto. |
| 2 | Rendimiento | 3 | La pantalla de entrada baja 336 KB de librería de sesión antes de mostrarse. Sin modo sin conexión. |
| 3 | Tema y tokens | 2 | Hay tokens, pero no son los de la marca aprobada. 53 colores sueltos en CSS y 8 en JSX. |
| 4 | Adaptación a pantallas | 3 | 0 desbordes y táctiles de 48 px en celular. En PC con mouse varios controles miden 36 a 42 px. |
| 5 | Integridad | 3 | Hay voz y piezas propias. Las páginas legales son de plantilla y los colores por persona rompen la marca. |

**Diseño (heurísticas de Nielsen): 24 de 40 (Aceptable).** El problema más grave es de confianza: **la app muestra tres «totales» distintos para lo mismo**.

**Cifras:**
- Las 107 cifras sueltas revisadas usan números tabulares (`tabular-nums`).
- Solo algunas cifras dentro de frases no lo usan, pero no van en columnas.

**Detector automático:**
- 0 patrones de «UI genérica» en `src/`.
- 3 o 4 en cada página legal: contraste en modo claro, rótulo encima del título y resplandor decorativo.

---

## 2. Diagnóstico vista por vista y menú por menú

Prioridad: **P1** = antes de la siguiente versión · **P2** = en la reconstrucción · **P3** = pulido.

### Navegación (barra inferior en celular, barra lateral en PC) · `Nav.jsx`, `App.jsx`

**Bien:**
- Es una sola barra que se transforma: abajo en celular, riel en tableta y lateral contraíble en PC.
- Respeta la regla de que ningún botón aparezca o desaparezca.
- Tiene atajos 1 a 6, `[` y Esc. Atrás cierra las hojas.

**P1 · El «+» cambia de significado según la pestaña.**
- En Presupuesto crea un presupuesto. En Planes, una meta. En Tarjeta, una compra.
- Quien quiere anotar un gasto desde Presupuesto termina en otro formulario.
- **Cambio:** el «+» siempre abre «Registrar», con el tipo arriba: Gasto, Ingreso, Con tarjeta y Mover. Viene preseleccionado según la pestaña (en Tarjeta, «Con tarjeta»). Crear presupuestos, metas y deudas pasa a un botón dentro de cada vista. El «+» no cambia de lugar.

**P1 · No se puede anotar una compra con tarjeta desde el «+» general.** Se resuelve con el mismo cambio.

**P2 · El «+» flotante tapa montos en celular** (dona de Tarjeta, «Ciclo a ciclo», pestaña «Total»).
- **Cambio:** integrarlo en la barra inferior como botón central de alto fijo.
- Quedan Inicio, Movimientos, [+], Tarjeta y Planes en la barra.
- Presupuesto pasa a ser una vista dentro de Movimientos, junto a «Te deben». Ajustes sigue en el avatar.
- Son 4 destinos y la acción, como pide la guía de barras inferiores.

**P3 · Íconos ambiguos:** Planes usa un poste de señales y Presupuesto una diana.
- **Cambio:** una alcancía para Planes y un vaso para Presupuesto, coherente con «Vasos».

**P3 · Los atajos de teclado (`kbd`) en PC** tienen contraste 2.8:1 y miden 10 px. **Cambio:** subirlos a 4.5:1 y 12 px. *(Resuelto en la sección 8: los números se quitaron y el atajo va en el aviso de cada botón.)*

### Inicio · `Resumen.jsx`

**P1 · Tres saldos que no cuadran** (verificado en el código).
- «Tienes en total» del hero y de la barra lateral sale de `monthTotals(tx,'')`, que **no suma el saldo con el que empezó cada cuenta**.
- La lista de cuentas (`accountBalances`) sí lo suma.
- Con los datos de ejemplo: hero $2.402.000, cuentas $3.002.000, Ajustes $2.752.000 y Planes $2.152.000.
- **Cambio:** una sola fuente de verdad (la suma de las cuentas, o los movimientos cuando no hay cuentas) y un solo nombre en toda la app.

**P2 · El número más grande no es el que importa.** El hero muestra el saldo bruto, y «Libre para gastar» queda escondido en «Ver cómo se calcula». **Cambio:** el hero pasa a ser la función estrella (sección 5).

**P2 · Demasiado en celular:** unas 8 secciones (saldo, tarjeta, Te deben con 3 pestañas, cuentas, tu mes, dona, análisis con 3 gráficas y últimos movimientos).
- **Cambio:** Inicio con tres bloques: lo libre, la tarjeta con Te deben, y los últimos movimientos.
- El análisis de ritmo, 6 meses y días pasa a «Ver análisis del mes», que se carga solo al pedirlo.

**P2 · Las cifras arrancan en $0 cada vez que entras** (conteo de 900 ms). Asusta y retrasa la lectura. **Cambio:** animar solo cuando el valor cambia por algo que hiciste.

**P2 · Primer uso frío.** Hay 4 estados vacíos apilados, «Tienes en total $0», y «No debes nada en la tarjeta» sin tarjeta configurada.
- **Cambio:** un primer paso único, «¿Cuánto tienes hoy y dónde?» (cuentas con su saldo), y luego «Anota tu primer gasto».

**P2 · «Deberías llevar unos $289.000»** suena a regaño. **Cambio:** «Para no pasarte, a esta altura irías en unos $289.000».

### Movimientos · `Movimientos.jsx`

**Bien:** búsqueda, filtros, «Te deben» por persona y exportar a Excel.

**P2 · El total del día mezcla lo de otros.** El «Mercado de mamá» suma al gasto del día. **Cambio:** el total del día solo con lo tuyo, y lo prestado aparte en violeta.

**P3 · El buscador dice «Buscar: mercado, arriendo…»** (formato «X: Y» y se corta). **Cambio:** «Busca un gasto o ingreso».

**P3 · El placeholder tiene contraste 3.2:1.** **Cambio:** 4.5:1.

### Hoja «Registrar» · `Sheets.jsx`

**Bien:**
- Unos 3 a 4 segundos.
- El monto tiene el foco y teclado numérico.
- Hay Hoy y Ayer de un toque, recuerda la cuenta y deja deshacer 6 segundos.

**P2 · La categoría siempre empieza en Comida.** Si guardas rápido, se clasifica mal sin avisar. **Cambio:** recordar la última usada, como ya se hace con la cuenta.

**P2 · El `<dialog>` no tiene nombre accesible.** **Cambio:** `aria-labelledby` con el título.

**Nuevo:** mientras escribes el monto, una línea que diga «Después te quedan $X al día hasta el 30» (función estrella).

### Tarjeta · `Tarjeta.jsx`, `CardCharts.jsx`, `CreditCardFace.jsx`

**Bien:**
- «Pagas tú este ciclo» es el número protagonista, con «el banco te cobra X: Y son de otras personas» debajo.
- Es el corazón del producto y está bien resuelto.

**P2 · «Ya pagué este ciclo» se puede tocar antes del corte**, y dice «El banco te cobra» en presente.
- **Cambio:** con el ciclo abierto, «El banco te cobrará».
- El botón de pago aparece después del corte, o como «Pagué por adelantado».
- Un check en lugar del candado.

**P2 · La barra de cupo** está bajo «Deuda tuya en total», pero mide el cupo total con lo de otros. **Cambio:** una barra en dos tonos (latón lo tuyo y violeta lo de otros) con su propio rótulo.

**P2 · La pestaña se llama «Me deben»** y el resto de la app dice «Te deben». **Cambio:** «Te deben» en todas partes.

**P3 · La tarjeta dibujada** (chip, ícono de pago sin contacto, textura) ocupa media pantalla en celular, y el nombre sobre el brillo tiene contraste de unos 2.9:1.
- **Cambio:** una franja sobria con el nombre, los últimos 4, el corte y el pago.

**P3 · Gráficas: «Tu ritmo en este ciclo»** usa los días 1 a 30 en el eje. **Cambio:** fechas cortas, como «Pulso del ciclo».

### Presupuesto · `Presupuesto.jsx`, `charts/Vasos.jsx`

**P2 · Dos porcentajes con distinto sentido:** «+23 %» quiere decir «te pasaste» y «75 %» quiere decir «usado». Además, el color de la categoría se confunde con la alarma.
- **Cambio:** siempre «% usado».
- El exceso, en palabras: «Te pasaste $14.000».
- El relleno en latón, y el rojo solo al pasarte.

### Planes (Ahorros y Deudas) · `Metas.jsx`

**P3 · «Apartado en tus metas»** muestra dos totales: $1.170.000 y «llevas $1.090.000». **Cambio:** una sola cifra, con la meta sin tope explicada aparte.

### Te deben · `Owed.jsx` (Inicio y Movimientos)

**P2 · Cada persona tiene un color según su posición en la lista** (Mamá azul, Andrés naranja), y cambia cuando cambia el orden. Rompe la regla «violeta solo para lo de otros».
- **Cambio:** todas las personas en la gama violeta, distinguidas por su inicial.
- Además se arregla el choque pendiente de la categoría Ocio, que hoy es violeta.

**P2 · Una deuda vencida de otra persona sale en rojo de gasto**, como si fuera tuya. **Cambio:** violeta con el texto «vence hace 3 días».

### Ajustes · `Ajustes.jsx`

**P1 · Faltan controles que la política de privacidad promete:**
- Exportar desde Ajustes.
- Borrar la cuenta (hoy solo se puede escribiendo un correo).

**P2 · No hay modo discreto, y la tarjeta solo se configura tocando la tarjeta dibujada.**

**Cambio:** una sección «Privacidad y datos» con:
- Ocultar cifras.
- Descargar todos mis datos.
- Borrar mis datos y mi cuenta.
- Cerrar sesión en este equipo.

Además, «Tarjeta» como entrada propia de Ajustes.

### Pantalla de entrada · `SignIn.jsx`

**Bien:** el recibo que se imprime es propio y cálido.

**P2 · Falta «¿Olvidaste tu contraseña?»**, y los errores que no están traducidos salen en inglés. **Cambio:** agregar la recuperación y un mensaje genérico en español.

**P2 · «Crear cuenta» no menciona los Términos ni la Privacidad.** **Cambio:** «Al crear tu cuenta aceptas los Términos y la Privacidad», con enlaces.

**P3 · El botón «Ver» de la contraseña mide 36 px de alto.** **Cambio:** 44 px.

### Páginas legales · `public/privacidad.html`, `public/terminos.html`

**P1 · Prometen funciones que no existen** («exportarlos (Ajustes)» y «Exporta y elimina tu cuenta cuando quieras»).

**P2 · Falta:**
- La Ley 1581 de 2012 (protección de datos personales en Colombia).
- Responsable, finalidad y canal para ejercer los derechos.
- Explicar la copia en el dispositivo (caché local).
- Explicar las cookies de sesión propias desde el 16 de diciembre de 2026.

**P2 · Usan otro mundo visual:**
- Degradados, insignia con «M» y rótulo en mayúsculas espaciadas.
- Numeración 01/02.
- Texto latón sobre fondo claro con contraste de 1.8 a 1.9:1 en modo claro.

---

## 3. Identidad visual: terminar el sistema aprobado

**Principio:** la app es para operar, no para vender. La personalidad va en los detalles precisos, no en la decoración.

### Paleta
Son tokens semánticos. Todo deriva del negro cálido.

| Token | Valor (propuesto) | Para qué |
|---|---|---|
| `--ground` | #0f0b05 | fondo, negro cálido más profundo |
| `--surface` | #1b1305 | paneles (el negro de la marca) |
| `--surface-2` | #261c0c | panel elevado o campo de texto |
| `--line` | #33281a | trazo fino de 1 px, en lugar de sombras |
| `--paper` | #f5f2ea | texto principal y «lo que queda» |
| `--paper-2` | #cfc7b6 | texto secundario (≥ 4.5:1 sobre `--surface`) |
| `--brass` | #e8b04b | lo gastado, lo tuyo y la acción principal |
| `--ext` | #9085e9 | **solo** la plata de otros |
| `--alert` | coral a calibrar | solo lo real: vencido, pasado del límite, error |
| `--good` | verde suave a calibrar | solo la confirmación («al día», «guardado») |

**Qué cambia:**
- El verde deja de ser el color de los ingresos y el coral el de los gastos.
- Los ingresos van en papel con «+». Los gastos van en latón.
- El rojo queda para alarmas reales, siempre con ícono y texto, nunca solo color.
- Todo se valida con el script de contraste y daltonismo antes de usarlo.

### Tipografía
- **Se mantienen Sora (texto) y JetBrains Mono (cifras).** Ya están en las piezas y las cifras en mono tabular son un sello útil en finanzas.
- **Se corrige la jerarquía:**
  - Escala de 1.25 o más (hoy 1.2).
  - Títulos h1 → h2 → h3 sin saltos.
  - Nada por debajo de 12 px.
  - `text-wrap: balance` en títulos.
- Las cifras dentro de frases también con `tabular-nums`.

### Superficies y tarjetas
Cada tipo de bloque tiene su propia forma, no la misma caja repetida:
- **Hero:** sin caja, el número sobre el fondo, con su contexto de tiempo («hasta el 30 de dic»).
- **Libro mayor** (desgloses): filas con puntos guía, sin tarjetas.
- **Listas de movimientos:** filas separadas por un trazo de 1 px y agrupadas por día. El ícono de la categoría va sin el cuadrado de color.
- **Tarjeta de crédito:** una franja.
- **Gráficas:** panel con una tabla accesible (ya existe) y tooltips.
- **Bordes:** 1 px y contraste de tono. Sin sombras grandes.
- **Logo «Corte»:** su muesca aparece solo donde se separa lo tuyo de lo de otros.

### Estados
- **Carga:**
  - El primer arranque sin caché muestra un esqueleto fiel a Inicio, en lugar de solo el logo.
  - Al volver, la caché se muestra al instante, como hoy.
- **Vacío:** un primer paso guiado en lugar de 4 vacíos.
- **Error y sincronización:**
  - Un estado discreto: «Guardado», «Sin conexión: se sube al volver», «No se pudo guardar: reintentar».
  - Hoy, si falla, nadie se entera.

### Movimiento
- Una sola animación de entrada por vista.
- Respuesta a lo que tocas: abrir, confirmar o deshacer.
- Sin contar cifras al entrar.
- Ya se respeta «reducir movimiento» y se anima solo con transform y opacity: se mantiene.

---

## 4. Privacidad, anonimato y documentos legales

**Lo que ya está bien:**
- La sesión vive en una cookie propia del dominio desde el 16 de diciembre.
- No hay analítica ni terceros en el navegador. Solo se conecta a su propio dominio (CSP `connect-src 'self'`).
- La API rechaza pases anónimos, valida la forma del documento y no guarda caché de respuestas.

**Brechas y plan:**

| Brecha | Plan |
|---|---|
| No hay «ocultar cifras» | **Modo discreto:** un botón con ojo en la barra superior en celular y al pie de la barra lateral en PC, más el atajo `H`. Muestra `$ •••••` en todas las cifras, también en gráficas y avisos. Se puede activar por defecto en Ajustes y se recuerda en el dispositivo. Los lectores de pantalla oyen «oculto». |
| El documento entero queda en `localStorage` (`mf:<id>`) en texto plano. En un PC compartido sobrevive si al cerrar sesión había algo sin subir. | Al cerrar sesión se ofrece subir lo pendiente. Si no se puede, se pregunta antes de dejarlo («Hay cambios sin guardar en este equipo: ¿borrarlos o guardarlos para la próxima?»). La clave deja de llevar el id interno: pasa a un resumen (hash) del id. |
| No se puede borrar la cuenta desde la app | **«Borrar mis datos y mi cuenta»** con confirmación escribiendo «BORRAR». Borra la fila de datos en la base. Para el usuario de inicio de sesión, **no sé todavía** si Neon Auth permite borrarlo desde la app: la librería tiene `delete-user`, pero hay que ver si está activado en Neon. Si no, se borra desde nuestra API. Lo compruebo al empezar la Fase 2 y te digo qué salió. |
| No hay exportar todo | **«Descargar todos mis datos»** en Ajustes: un JSON completo, útil también como copia de seguridad, más el Excel que ya existe. |
| `console.error` imprime objetos de error | Solo un mensaje corto, sin el objeto. |
| Ajustes muestra el correo completo | Con el modo discreto, el correo se enmascara (`m•••@gmail.com`). |
| Bloqueo rápido | «Cerrar sesión en este equipo», visible en Ajustes. **No** propongo PIN ni huella: un PIN en una web no protege de verdad los datos guardados y daría una falsa sensación de seguridad. |
| Textos legales | **Reescritura** con lenguaje claro. Responsable y canal de contacto. Datos exactos que se guardan (cuenta, contenido, copia local, cookie de sesión). Para qué. Dónde (Neon, Vercel, Google). Cuánto tiempo. Cómo ejercer los derechos según la Ley 1581 de 2012, y que las solicitudes y quejas se pueden llevar a la SIC. Cómo exportar y borrar **desde Ajustes**. Edad mínima. Fecha real. Mismo sistema visual de la app y contraste AA en claro y oscuro. **Debe revisarlo una persona antes de darlo por definitivo.** |

---

## 5. Función estrella: «Libre al día»

**Qué falta hoy:**
- La app sabe cuánto tienes, cuánto debes de la tarjeta (solo lo tuyo), qué cuotas vencen y cuánto apartaste en metas.
- Pero no responde la pregunta diaria: **«¿cuánto puedo gastar hoy sin quedarme corto?»**.
- Copilot o Monarch lo resuelven con «safe-to-spend». Aquí se puede hacer mejor, porque esta app ya separa lo de otros.

**Qué muestra el hero de Inicio:**

```
Libre para gastar
$ 1.240.000
≈ $ 88.500 al día hasta el 30 de dic (14 días)
Ver cómo se calcula ▾
```

**El cálculo** (todo dato ya existe en la app):

```
libre = lo que tienes (suma real de cuentas)
      − lo tuyo pendiente de la tarjeta (ciclos sin pagar)
      − cuotas de deudas que vencen antes del próximo ingreso
      − apartado en metas
por día = libre ÷ días hasta el próximo ingreso
```

**De dónde sale la fecha del próximo ingreso:**
- Se calcula sola con la fecha en que suele entrar tu ingreso fijo (el día más común de la categoría Salario en los últimos 3 meses).
- Se puede fijar a mano en Ajustes («Me pagan el día…», o quincenal).
- Si no hay datos, se usa fin de mes y se dice.

**Dónde aparece:**
1. **Inicio:** es el número principal. El desglose es el mismo libro mayor de hoy, con una línea por resta.
2. **Hoja «Registrar»:** mientras escribes el monto, aparece «Después te quedan ≈ $79.000 al día». Así simulas una compra antes de hacerla, sin otra pantalla.
3. **Con tarjeta:** también resta, porque lo tuyo de la tarjeta igual sale de tu plata.

**Cómo se ve:**
- Tono sereno.
- Si el valor por día es negativo, dice «Este mes vas justo: faltan $X para llegar al 30», con una sugerencia (ver qué categoría va más alta). Sin rojo alarmante.
- Respeta el modo discreto.

**Calidad:**
- La lógica va en `finance.js`, con pruebas en `scripts/check-finance.mjs`: sin cuentas, con tarjeta pagada, cuota que vence después del ingreso, sin ingresos, quincena, y que lo de otros no reste.

---

## 6. Optimizaciones técnicas

**Rendimiento:**
- Precargar las fuentes principales.
- Bajar el SDK de sesión (336 KB) sin bloquear la pantalla de entrada. Se pinta primero y el SDK llega después. Se mide antes y después.
- Cargar las gráficas de Inicio y de Tarjeta solo al abrirlas (`lazy`).
- Quitar la cuenta de cifras desde $0 al montar.

**Funciones:**
- **Modo sin conexión real:** un service worker sencillo, sin librería, que guarde la app para abrir sin internet. Los cambios se suben al volver (eso ya funciona).
- **Respuesta instantánea al crear, editar y borrar:** ya es así hoy, porque se guarda en pantalla primero y se sube después. Se añade el estado de sincronización visible.
- **Sincronización:** no volver a montar la app si llegan datos de otro dispositivo con una hoja abierta (hoy se pierde lo escrito). Se aplica al cerrarla.
- **IDs con `crypto.randomUUID()`** en vez de `Date.now()`.

**Accesibilidad:**
- Títulos sin saltos.
- Nombre accesible en las hojas.
- 44 × 44 px también con mouse en los controles pequeños (hoy 36 a 42 px).
- Contraste ≥ 4.5:1 en los 4 casos medidos.

**Limpieza:**
- Colores sueltos pasan a tokens.
- Borrar CSS sin uso.
- Actualizar `PRODUCT.md`, que dice «localStorage sin backend» y «Chart.js».

---

## 7. Orden de trabajo para la Fase 2 (de corrido)

1. **Cálculos:** corregir los tres totales, la función «Libre al día» con sus pruebas, y que lo de otros no se mezcle en los totales del día.
2. **Sistema visual:** tokens de la marca, tipografía, superficies y estados de carga, vacío y error.
3. **Navegación y registro:**
   - Barra con el «+» central.
   - Presupuesto dentro de Movimientos.
   - Hoja «Registrar» con «Con tarjeta» y la última categoría usada.
4. **Vista por vista:** Inicio, Movimientos, Tarjeta, Presupuesto, Planes, Te deben, Ajustes y la pantalla de entrada.
5. **Privacidad:**
   - Modo discreto.
   - Descargar todos mis datos.
   - Borrar la cuenta.
   - Caché local más segura.
   - Páginas legales reescritas.
6. **Técnico:** carga diferida, fuentes, service worker, accesibilidad y limpieza.
7. **Verificación:**
   - Compilación de producción.
   - `check-finance`.
   - Pruebas en el navegador en celular, tablet y PC sin GPU: consola limpia, sin desbordes, táctiles y contraste.
   - Comparar con esta auditoría.

**Al terminar, queda de tu lado:**
- La revisión legal por una persona.
- Si hace falta, activar el borrado de usuarios en la consola de Neon.
- Confirmar que la publicación va solo a producción (`main`), como siempre.

---

## 8. Limpieza de aspecto de plantilla (18 de diciembre de 2026)

Revisión hecha sobre la app con datos de ejemplo, en celular (360 y 375 px), tableta (800 px) y PC (1366 px), con la barra abierta y contraída.

### Lo que se retiró

| Elemento | Dónde estaba | Por qué | Qué lo reemplaza |
|---|---|---|---|
| Números 1 a 6 junto a cada sección | Barra lateral del PC | Ruido de plantilla: se leían como contadores | El atajo sigue funcionando y se ve en el aviso al pasar el mouse («Inicio · tecla 1») |
| Tarjeta «Libre por día» de abajo | Barra lateral del PC | Repetía el número de Inicio en todas las pantallas | Nada: el monto vive en Inicio |
| «Todo guardado» en la esquina | Barra lateral del PC | Competía con el contenido | Va bajo «Mis Finanzas», igual que en el celular; en la barra contraída queda solo el ícono |
| Ojo suelto junto a la tarjeta | Barra lateral del PC | Sin etiqueta, colgado de la tarjeta | Una fila del menú, «Ocultar cifras» / «Mostrar cifras» (tecla H) |
| «Tus cuentas» | Inicio | Repetía las cuentas que ya están arriba de Movimientos y el total del cálculo | El total sigue en «Cómo se calcula»; cada cuenta, en Movimientos |
| «Registrar compra» | Cabecera de Tarjeta | Duplicaba «Registrar»: estando en Tarjeta ya abre una compra con tarjeta | «Registrar» del menú (y la invitación de la lista vacía) |
| «Repartido en N días… $X al día» | Cálculo de Inicio | Era la tercera vez que salía el monto por día | La línea grande de arriba |
| «Tienes $X · de la tarjeta, lo tuyo: $Y» | Inicio en PC | Repetía las dos primeras líneas del cálculo, que en el PC se ve abierto | Se deja solo en el celular, donde el cálculo va plegado |
| «+$X en la tarjeta» en cada persona | Te deben (Inicio y Movimientos) | Segunda deuda metida en la fila de otra vista | La pestaña «Total», el resumen «Y $X más en la tarjeta» y, dentro de la persona, «Ver su deuda total» |

### Textos reescritos

- Inicio, monto por día: «≈ $120.348 al día hasta el 10 ene (23 días)» → «$120.347 al día durante 23 días, hasta el 10 ene.»
- Inicio, celular: «Tienes $3.002.000 · de la tarjeta, lo tuyo: $234.000» → «Tienes $3.002.000 y debes $234.000 de la tarjeta.»
- Tarjeta en Inicio: «Tarjeta al día · cierra en 4 días / llevas en este ciclo (solo lo tuyo)» → «La tarjeta cierra en 4 días / Lo tuyo en este ciclo». Con corte vencido: «Pagas la tarjeta el 14 ene».
- Hoja Registrar: «Después te quedan ≈ $X al día» → «Te quedarían $X al día».
- Presupuesto: «Unos $14.429 por día» → «$14.428 por día». La proyección por categoría se redondea a miles («unos $579.000» y no «unos $578.667»), porque es una estimación.

### Cálculos revisados y una diferencia encontrada

- **Diferencia (corregida):** el monto por día se redondeaba hacia arriba (`Math.round`). Con los datos de ejemplo, $120.348 × 23 días = $2.768.004, $4 más de lo libre ($2.768.000). Lo mismo pasaba en Presupuesto ($202.000 ÷ 14 = $14.428,57, se mostraba $14.429) y en la línea de la hoja Registrar. Ahora los tres redondean hacia abajo, y `check-finance` comprueba que el monto por día multiplicado por los días nunca pase de lo libre.
- **Cuadran, sin cambios:**
  - Libre para gastar: $3.002.000 en cuentas − $234.000 tuyos en la tarjeta = $2.768.000.
  - Tu mes: entró $2.460.000 − salió $1.578.000 = te quedó $882.000.
  - Tarjeta: deuda tuya $234.000 (igual en Inicio y en Tarjeta).
  - Te deben de la tarjeta: $242.000 = $120.000 (Mamá) + $80.000 (Andrés) + $42.000 (Laura), solo lo pendiente.
  - «Ocupado por otras personas» en el cupo: $487.000. Incluye lo que ya te pagaron pero sigue en ciclos sin pagar al banco. Es correcto: el cupo se libera cuando pagas la tarjeta, no cuando la persona te paga a ti.
  - Presupuesto: $710.000 − $508.000 = $202.000. Ocio pasó su límite por $14.000 y eso se descuenta del total (no se esconde).
- Los saldos negativos se siguen mostrando con su signo; no se tocó nada de eso.

### Vasos y Lista con límites superados

- Vasos: el que se pasa dice «Te pasaste $14.000» encima, en rojo. Contraste 6,9:1 sobre el panel. Los montos «/ $60.000» dan 6,7:1. Todo pasa el mínimo de 4,5:1.
- Lista: barra roja llena, aviso «Te pasaste por $14.000» con ícono, y «123% usado». No depende solo del color.
- Ocio es verde (`#a5d6a7`) y las cuentas con el violeta viejo se corrigen solas (`fixCats`): el violeta queda solo para la plata de otros.

### Verificación

- `npm run lint` (ESLint): sin errores. El proyecto ya tiene linter. **No hay typecheck:** la app es JavaScript sin TypeScript.
- `npm run check` (`scripts/check-finance.mjs`): todo bien, con la nueva comprobación del monto por día.
- `npm run build`: compila.
- Navegador, sin errores en la consola. Sin desbordes horizontales en 360, 375, 800 y 1366 px. Barra lateral abierta y contraída, sin aplastarse.
- Se respetó la regla de la barra fija: ningún botón aparece o desaparece según la pestaña.
