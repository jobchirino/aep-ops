# CONTEXT.md - Sistema Operativo AEP Medicare (EduFuture / Equipo AEP)

## 1. Reglas Estrictas de Stack y Código
- **PROHIBIDO USAR TYPESCRIPT:** Todo el código debe ser JavaScript puro (`.js`, `.jsx`, `.mjs`). No crear archivos `.ts` ni `.tsx`.
- **Framework:** Next.js (App Router) en directorio `src/app`.
- **Base de Datos:** PostgreSQL (Neon.tech) con Prisma ORM (`prisma/schema.prisma`).
- **Estilos:** Tailwind CSS + componentes limpios con `lucide-react`.
- **Mutaciones:** Usar Server Actions de Next.js (`"use server"`) con `revalidatePath`.
- **Autenticación y Firma Automática:** Basada en cookies JWT (`jose`). TODA acción (crear nota en línea de tiempo, cambiar estado, reclamar cliente, guardar 21/13 puntos, actualizar documentos) DEBE obtener el usuario en sesión mediante `await getCurrentUser()` en el servidor y atribuir el registro a ese `user.id` automáticamente, sin pedirle al usuario que escriba su nombre. La sesión dura **400 días** desde cada login.

## 2. Usuarios del Equipo (Cuentas Preconfiguradas)
1. **Job** (`job@edufuture.org` - Rol: `AGENT`, código: `JOB`)
2. **Maria** (`maria@edufuture.org` - Rol: `AGENT`, código: `MARIA`)
3. **Gabriela** (`gabriela@edufuture.org` - Rol: `AGENT`, código: `GABY`)
4. **Fernando** (`fernando@edufuture.org` - Rol: `AGENT`, código: `FER`)

> No existe el rol `BOSS`. Todos los usuarios son agentes.
> Tatiana **no es usuaria del sistema**: recibe las aplicaciones por un chat externo.

## 3. Flujo Operativo del Caso (Pipeline AEP)
Cada cliente de AEP proviene de una de 5 categorías: `NO_RENOVABLE`, `NO_COMISIONABLE`, `CLOVER_REENROLL`, `CANCELADO` o `ENTRANTE`. Los casos `ENTRANTE` son clientes que ya existen en Radius o leads importados y llaman por su cuenta para un cambio de plan; se agregan desde el buscador de clientes y leads del dashboard. La categoría puede editarse desde la cabecera del detalle del caso; cada cambio se registra como `CATEGORY_CHANGE` firmado. Y pasa por estas etapas (`stage`):
1. `SIN_CONTACTAR`: Pendiente de primera llamada.
2. `EN_SEGUIMIENTO`: No contestó (NC), se dejó SMS/Voicemail, o pidió que lo llamen en otra fecha (`nextFollowUpAt`).
3. `PUNTOS_COMPLETOS`: Ya se levantaron los 21 puntos en llamada y se generaron los 13 puntos.
4. `BUSCANDO_PLAN`: Evaluando plan comisionable 2027 (Estrategia).
5. `ESPERANDO_FIRMA`: Plan elegido, esperando firma de SOA / Enrollment del cliente.
6. `CERRADO_DOCS_ENVIADOS`: Documentos completos, checklist validado y fechas calculadas. El agente envía la aplicación a Tatiana por chat. **Etapa final exitosa.**
7. `DESCARTADO`: Se cambió con otro agente, no desea renovar o número inválido definitivo.

> No existen estados legacy: cualquier caso importado que ya estaba enviado/aplicado se migra a `CERRADO_DOCS_ENVIADOS`.

## 4. Bloqueo en Tiempo Real ("En Llamada")
- Cuando un agente abre un caso y pulsa **"📞 Marcar En Llamada"**, el campo `lockedByUserId` se asigna a ese agente y `lockedAt` guarda la hora.
- En la lista general, los demás agentes ven un indicador rojo/ámbar: `"📞 Job está trabajando este caso ahora"` para evitar llamadas duplicadas.

### 4.1 Asignación de casos
- Cualquier agente puede cambiar el agente asignado desde la cabecera del detalle o desde el select de la columna "Agente" del dashboard.
- Cada cambio registra un `TimelineEvent` de tipo `ASSIGNMENT` firmado por el usuario en sesión.
- El cliente debe existir previamente en Radius o ser un lead importado; un cliente o lead solo puede tener un caso AEP. Si ya tiene uno, se abre el existente.

### 4.2 Meta de 50 aplicaciones AEP
- Solo cuentan los casos en `CERRADO_DOCS_ENVIADOS` que **no** sean de categoría `ENTRANTE` (Entrante / Cambio de plan).
- Los casos `ENTRANTE` cerrados no incrementan la meta.
- Si se cambia la categoría de un caso cerrado, la meta se ajusta automáticamente.

### 4.3 Leads
- Los leads viven en la tabla `Client` con `source = 'LEAD'`; los clientes de Radius tienen `source = 'RADIUS'`.
- Se importan desde `data/leads_26_11_05.csv` con:
  1. `node prisma/import-leads.mjs --dry-run` (revisión, no escribe).
  2. `node prisma/import-leads.mjs` (importación real).
- El import es idempotente por `radiusRecordId = LEAD_<Record ID>`. Si se corre dos veces, actualiza el mismo lead y no duplica.
- Regla de duplicados: se omite un lead **solo si coinciden el nombre normalizado Y el teléfono** con un cliente o lead existente. Si solo coincide el teléfono pero el nombre es distinto, se importa (parejas que comparten número). Si solo coincide el nombre con otro teléfono, también se importa.
- Los leads sin nombre se omiten; los leads sin teléfono se importan y se reportan para revisión.
- Se guardan `leadStatus`, `leadTemperature`, `leadTags` y `leadAssignedUser` para mostrarlos en el buscador. El detalle del caso muestra los badges `Lead` y `Fallecido`.
- En `Nuevo caso AEP` se buscan clientes y leads. Los leads muestran un badge `Lead` y los fallecidos un badge `Fallecido`. Se pueden agregar al AEP con el mismo formulario.
- Al crear el caso desde un lead, la nota de la línea de tiempo dice `Lead entrante agregado al AEP desde el directorio de leads` o `Caso creado desde un lead del directorio`.

### 4.4 Pendientes
- La ruta `/pendientes` muestra los casos no cerrados con `nextFollowUpAt`, asignados al usuario en sesión o sin agente.
- Se agrupan en **Vencidos**, **Hoy** y **Próximos**, usando la hora de New Jersey (ET).
- El botón **Hecho** limpia `nextFollowUpAt` y registra un evento firmado en la línea de tiempo. No cambia la etapa.
- Si no se marca Hecho, el caso permanece pendiente.
- Al cerrar el caso o pasarlo a `DESCARTADO`, el seguimiento se limpia automáticamente.
- El badge del header enlaza a `/pendientes`.

### 4.5 Filtros del dashboard
- El dashboard permite filtrar la lista por **categoría**, etapa, agente y búsqueda por nombre/teléfono.
- Las cinco tarjetas de categoría también aplican el filtro al hacer clic; al hacer clic en la activa, lo quitan.
- Los filtros se conservan entre sí y se reflejan en la URL (`?category=...&stage=...&agent=...&q=...`).

### 4.6 Clover ReEnroll
- Nueva categoría `CLOVER_REENROLL` para clientes con planes Clover descontinuados que deben re-enrolarse.
- Los casos creados por el listado quedan en `SIN_CONTACTAR` y sin agente asignado.
- El listado se importa con:
  1. `node prisma/import-clover-reenroll.mjs --dry-run`
  2. `node prisma/import-clover-reenroll.mjs`
- El importador cruza por CP, MBI, nombre + DOB, nombre + teléfono o teléfono + DOB. Los casos dudosos se dejan para revisión y no se crean automáticamente.
- Después de confirmar una coincidencia dudosa, se puede ejecutar `node prisma/import-clover-reenroll.mjs --include-review` para crearla usando el cliente existente.
- No se crean clientes nuevos ni se duplican casos: un cliente solo puede tener un caso AEP.
- Los casos `CLOVER_REENROLL` **sí cuentan** para la meta de 50; la meta solo excluye `ENTRANTE`.

### 4.7 Crosswalk 2027
- La ruta pública `/reportes/crosswalk-2027` cruza el plan actual de cada cliente con el `PlanCrosswalk` 2027.
- Incluye clientes con y sin caso AEP. Para clientes sin AEP usa la póliza más reciente de Radius.
- Acciones: `Terminated` y `Consolidated` = cambiar; `SAR` = chequear si el área reducida excluye al cliente y, si aplica, cambiar; `SAE` = informar.
- `Renewal Plan`, `New Plan` e `Initial Contract` no generan acción.
- Cada fila incluye el plan actual, el cruce con el crosswalk, el status, la etapa AEP y un enlace directo a Radius.
- El status de la póliza actual se importa desde el snapshot de Radius (`prisma/import-radius-status.mjs`) a `RadiusPolicyStatus`. `Active` cuenta como activo; `Termed`, `Canceled` y `Lapsed` como no activos; `Submitted` y `Pending` como en proceso; vacío o sin coincidencia como sin dato.
- La tabla del reporte permite filtrar por grupo de status, acción, caso AEP, estado y búsqueda. El PDF incluye la columna y la leyenda de status.

### 4.8 SEP 2027
- La ruta `/sep-2027` muestra los casos SEP 2027 creados desde el crosswalk.
- `AepCase` ahora tiene `campaign` (`AEP_2027` o `SEP_2027`), `subcategory` y `crosswalkStatuses`.
- Los status Terminated/Consolidated se guardan como `NO_RENOVABLE` con subcategoría `TERMINATED`, `CONSOLIDATED` o `MIXED`. SAR y SAE tienen categorías propias.
- Los casos SEP se generan con `prisma/seed-sep-2027-cases.mjs`; el script es idempotente y no resetea etapa, agente ni notas de casos existentes.
- El dashboard SEP tiene filtro `active=1` (`Solo activos`) que muestra únicamente casos con `radiusStatus = Active`; se combina con categoría, subcategoría, etapa, agente y búsqueda, y las cards/contadores reflejan el filtro. La card **Activos Radius** funciona como toggle.
- SEP oculta los clientes que tienen un caso AEP con etapa `DESCARTADO` o `CERRADO_DOCS_ENVIADOS` (no se borra el caso SEP; solo se excluye de lista, contadores y paginación). Si el caso AEP está en una etapa no concluyente, el cliente sigue en SEP con el badge **Intentado en AEP · [etapa]**, enlazado al caso AEP.
- Los casos con categoría `SAR` tienen una clasificación adicional `sarStatus` (`AFECTADO` | `NO_AFECTADO`; `null` = sin clasificar). Se edita en el encabezado del caso con un solo select, se muestra como badge y se filtra en SEP con `?category=SAR&sar=AFECTADO|NO_AFECTADO|SIN_CLASIFICAR`. Al cambiar la categoría fuera de SAR, la clasificación se limpia.
- Un caso con `radiusStatus = Active` puede marcarse manualmente como `Canceled` desde el detalle del caso; se guarda `radiusStatusManual = true` y un evento `RADIUS_STATUS_CHANGE` en el timeline. La reconciliación y el seed de SEP no sobrescriben `radiusStatus` cuando el override manual está activo; los reportes de crosswalk/SAR también usan el status manual efectivo. El caso deja de contar en `Solo activos` y en los contadores de activos.
- La póliza actual para SEP se toma de `RadiusPolicyStatus` (última póliza por `effectiveDate`, desempate por `policyIndex`), no de `rawPoliciesJson`. El snapshot activo es `report_26_12_11.csv`.
- `prisma/reconcile-sep-2027-cases.mjs` reconcilia los casos SEP: crea nuevos afectados, actualiza plan/categoría conservando etapa/agente/notas y elimina los que no tienen progreso. Los casos que salen con progreso se archivan como `DESCARTADO` y se marcan `crosswalkExcluded = true` para que no cuenten en el pipeline.
- AEP y SEP usan las mismas etapas, búsqueda, asignación, seguimiento y cierre.
- Los casos SEP con subcategoría `CONSOLIDATED` tienen la opción **Cierre por cambio automático**: pasan a `CERRADO_DOCS_ENVIADOS` sin checklist, fechas ni documentos y generan una nota en el timeline. `TERMINATED` y `MIXED` no tienen esta opción. El cierre normal guarda `closureType = DOCS_SENT` y el automático `AUTO_CONSOLIDATED`.

### 4.9 Cancelados por verificar
- La ruta `/cancelados-por-verificar` lista los 78 clientes del reporte `report_26_12_11.csv` cuya última póliza es `Termed` o `Canceled` y que no tienen fecha útil en las notas.
- Todos los agentes pueden ver el listado completo; el filtro por agente permite ver solo los asignados a JOB, MARIA o GABY.
- La asignación es de 26 clientes por agente y se genera con `prisma/seed-cancellation-reviews.mjs`; el script no reasigna revisiones existentes.
- La lista muestra datos básicos, plan actual, status, effective date y enlace directo a Radius. No modifica casos AEP/SEP.
- Cada revisión tiene un `status` (`SIN_VERIFICAR` por defecto, `PASSED_AWAY`, `POSIBLE_RECUPERACION`, `CANCELADO_SIN_POSIBLE_RECUPERACION`) y una `note`. `Posible recuperación` y `Cancelado sin posible recuperación` exigen nota; `Passed away` no. Solo el agente asignado puede actualizar estado y nota; todos pueden ver el listado completo.

### 4.10 SAR 2027
- La ruta pública `/sar-2027` muestra únicamente los clientes con SAR activo (`Active` + acción `check`).
- Separa los que ya tienen plan nuevo asignado de los pendientes de validar área.
- La vista es mobile-friendly: tarjetas en pantallas pequeñas y tablas en desktop, con botón directo a Radius.
- El SAR sigue requiriendo validación manual de área por ciudad/ZIP; el crosswalk no incluye áreas de servicio.

### 4.11 Reporte ejecutivo
- La ruta pública `/reportes` muestra un resumen por categoría (sin Entrantes) con totales de clientes, cerrados, pendientes, en proceso, sin contactar y descartados.
- Los grupos son excluyentes: cerrados (`CERRADO_DOCS_ENVIADOS`), en proceso, sin contactar y descartados. Pendientes totales = en proceso + sin contactar.
- La sección de descartados muestra el motivo resumido de la última nota del caso. Si no hay motivo identificable, el cliente aparece en la lista **Sin motivo registrado**.
- El PDF se genera desde el navegador con el botón **Descargar PDF** (`window.print()`), usando estilos `@media print`.

## 5. Reglas de Negocio Críticas
### A. De 21 Puntos a 13 Puntos
- El formulario de **21 Puntos** guarda las respuestas de la llamada en JSON.
- Los **13 Puntos** se prellenan combinando:
  1. Datos extraídos de Radius (`fullName`, `gender`, `dob`, `phone`, `address`, `city`, `state`, `zip`, `county`, `mbi`, `partADate`, `partBDate`, `ssn`, `medicaidNumber`, `currentPlanName`).
  2. Datos capturados en los 21 puntos (`pcp`, `pensiones / trabajo anterior`, `401k / 403b`).
  3. Datos de cierre (`targetPlanName` como `ESTRATEGIA`, `targetEffDate` por defecto `01/01/2027`).
- Debe existir un botón **"Copiar Bloque de 13 Puntos"** que copie el formato exacto de texto requerido por la empresa.

### B. Validador de Planes No Comisionables
- Antes de confirmar el campo `ESTRATEGIA` (Plan Nuevo), el agente puede buscar por `Plan ID` (ej. `H5521-419`) o nombre y Estado en la tabla `NonCommissionablePlan`.
- El validador consulta **solo el catálogo 2027**. Los registros 2025/2026 se conservan como histórico y no generan alertas.
- Los estados se normalizan: `FL`, `Florida` y `FLORIDA` son equivalentes. También se soportan `ALL STATES` y valores compuestos como `DC, MD`.
- Si el plan aparece en la lista de no comisionables 2027 para ese Estado, mostrar alerta roja: `"⚠️ CUIDADO: Este plan figura como NO COMISIONABLE"`.
- **Wellcare 2027 usa una lista blanca:** los 57 planes de la pestaña `COMISIONABLE WELLCARE 2027` son comisionables. En el validador se selecciona el modo **Wellcare 2027**; si el plan no está en esa lista para el estado del cliente, se marca como **NO comisionable**.
- La lista blanca vive en la tabla `CommissionablePlan` y se importa con `node prisma/import-wellcare-2027-commissionable.mjs`. No se debe confundir con los registros históricos de Wellcare 2025/2026.

### C. Checklist Dinámico de Documentos por Aseguradora
- Si `targetCarrier` es **Clover** (case-insensitive), se requieren **4 documentos obligatorios**:
  1. `SOA`
  2. `Enrollment`
  3. `Attestation`
  4. `Statement of Understanding`
- Para **cualquier otra aseguradora** (Anthem, UHC, Humana, Aetna, Wellcare, etc.), se requieren **2 documentos obligatorios**:
  1. `SOA`
  2. `Enrollment`
- Solo cuando todos los documentos requeridos estén marcados en `true`, se habilita el botón **"✅ Marcar Docs Listos y Cerrar Caso"**.
- El cierre es definitivo: cambia `stage` a `CERRADO_DOCS_ENVIADOS`, guarda `docsChecklist`, `docsReady`, `soaDate`, `enrollmentDate`, `targetCarrier`, `targetPlanName` y `sentAt`, registra el evento `DOCS_READY` firmado por el agente y redirige al dashboard.

### D. Fechas de Documentos
1. **Regla de las 48 horas:** La `soaDate` SIEMPRE debe ser **2 días antes (48 horas)** de la `enrollmentDate`.
2. **Enrollment manual:** El agente puede escribir la `enrollmentDate`; la `soaDate` se calcula automáticamente 2 días antes. Esto permite cerrar hoy un caso con fecha de Enrollment anterior.
3. **Generar ambas:** El botón `⚡ Generar ambas` mantiene el cálculo automático según las reglas de compañía y estado.
4. **Regla de Compañía y Estado:**
   - Clientes con la **misma compañía (`targetCarrier`) y el mismo estado (`state`)** PUEDEN tener la misma `enrollmentDate`.
   - Clientes con la **misma compañía (`targetCarrier`) pero en DIFERENTE estado (`state`)** DEBEN tener una `enrollmentDate` de **un día después (+1 día)** respecto al último cliente registrado de esa misma compañía en otro estado. La fecha manual también respeta esta regla.
5. **sentAt:** La fecha de envío a Tatiana se puede escribir manualmente; si se deja vacía, se usa la fecha del día del cierre.

> Al cerrar el caso, el evento firmado dice: `"Documentos completados y enviados a Tatiana por chat"`. Tatiana recibe el paquete por chat externo; el sistema no tiene bandeja de salida ni usuario Tatiana.

### E. Generador Automático de Nota para Radius
- Cada evento registrado en la línea de tiempo genera un string listo para Radius con formato:
  `MM/DD/YYYY [NOMBRE_AGENTE]: Detalle del avance` (más link directo `radiusUrl` para abrir el perfil del cliente en RadiusBob en otra pestaña y pegar la nota en 2 segundos).