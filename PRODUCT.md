# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Una sola persona (el dueño), uso personal, en español y pesos colombianos (COP). Lo usa en móvil y en PC por igual, para registrar ingresos y gastos, vigilar presupuestos y controlar su tarjeta de crédito.

## Product Purpose
Finanzas personales en un solo lugar: ingresos, gastos, presupuestos por categoría, metas, deudas y una tarjeta de crédito con ciclos de corte y pago. Éxito: saber de un vistazo cuánto puede gastar al día sin quedarse corto hasta el próximo ingreso («Libre para gastar»: lo que tiene, menos lo suyo en la tarjeta, las cuotas que vencen antes y lo apartado en metas).

## Positioning
La tarjeta separa lo propio de lo ajeno: compras hechas a favor de otras personas no cuentan en la deuda propia, pero se siguen por persona (quién me debe qué).

## Operating Context
SPA Vite + React 18 con gráficos SVG propios, servida en Vercel (dominio oficial https://mis-finanzas-mankx.vercel.app). Cuentas con Neon Auth (correo o Google) y un documento JSON por persona en Neon Postgres; copia local en `localStorage` y service worker para abrir sin conexión. Moneda COP, fechas ISO.

## Capabilities and Constraints
- Movimientos de ingreso y gasto con categorías editables; presupuestos mensuales por categoría.
- Tarjeta: fecha de corte y de pago configurables; compras en un solo pago (sin cuotas ni intereses, decidido por el usuario); cada compra cae en el ciclo según la fecha de corte.
- Una compra puede marcarse como de otra persona: no suma a la deuda propia ni al mes, pero se agrupa por persona para seguimiento.
- Un gasto normal también puede marcarse «Lo pagué por otra persona»: sale del saldo pero no es gasto propio (no entra en categorías ni presupuestos); al marcarlo cobrado vuelve al saldo ese día. «Te deben» (en Inicio y en una pestaña de Movimientos) agrupa por persona y separa gastos de tarjeta; «Total» los suma, y dentro de cada persona se puede ver solo su deuda total; quien queda al día se archiva solo.
- Sin dependencias nuevas salvo que aporten claramente.

## Product Principles
- Lo que debo pagar yo siempre es el número principal; lo ajeno se muestra aparte, nunca mezclado.
- Los datos son de la persona: se pueden descargar (JSON o Excel) y borrar con la cuenta desde Ajustes. Modo discreto para ocultar montos.
- Móvil y escritorio tienen la misma prioridad, cada uno con su forma: barra inferior y hojas en el celular; barra lateral, panel de edición a la derecha y atajos de teclado en PC.
