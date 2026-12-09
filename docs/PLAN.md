# Nube a Nube — Plan de producto y ejecución

> Plan vivo. Se actualiza al cerrar cada fase. Base: [`ANALISIS-END-TO-END.md`](./ANALISIS-END-TO-END.md).
> Última actualización: 2026-10-24 (pausa de la Fase 4; foco en la confianza del contenido).

## Estado al 2026-10-24

El estado vivo (qué está hecho y qué falta) está en [`STATE.md`](./STATE.md); acá quedan las decisiones que cambian el plan.

- **Fase 4 en pausa.** Ya hay más plataforma (PWA, MCP, widgets, matriz de decisión, ADR) que contenido revisado: 5 patrones publicados y 6 en borrador. No se agregan funciones nuevas hasta que haya revisores por nube.
- **La verificación pasó a ser el cuello de botella, y se endureció.** La pre-verificación automática de los 74 gotchas encontró que cerca de un tercio tenía alguna afirmación que su fuente no respaldaba (`PRE-VERIFICACION.md`). Desde entonces: campo `verified_by` y badge "sin revisor externo", regla del validador que impide publicar un patrón sin al menos una revisión externa por nube, y un proceso de tres pasos para todo contenido nuevo (un agente escribe, otro lo verifica contra las fuentes oficiales, un tercero corrige). Guía para revisores en `REVISORES.md`.
- **Los patrones nuevos entran en borrador** y se publican solo con revisión humana: `app-secrets`, `controlled-egress`, `hub-and-spoke`, `preventive-guardrails`, `centralized-audit-logging` y `protected-origin-cdn`.
- **Renovate es el único bot de dependencias** (se descartó Dependabot). La app todavía no abrió su primer PR.
- **El repo pasó a público el 2026-10-24** y con eso el CI de GitHub volvió a correr (estaba bloqueado por un límite de la cuenta en repos privados). Todo lo anterior se había validado en local con las mismas versiones y comandos del CI; la primera corrida real sobre `main` pasó 40 de 40 jobs (uno tras un reintento por un error de conexión del runner).


---

## 1. Norte

**Misión:** que cualquier ingeniero que domina una nube pueda diseñar bien en otra, entendiendo
*dónde se rompe la analogía*, sin pagar nada y en su idioma.

**Posicionamiento (una línea):** _patrón de negocio → arquitectura equivalente en 3 nubes → por qué NO es
equivalente → Terraform verificado → piso de costo._ Las tablas 1:1 ya existen; esto no.

**Diferenciales que defendemos en cada decisión:**

| # | Diferencial | Cómo se garantiza (no opinión: mecanismo) |
|---|---|---|
| D1 | **Patrones, no servicios** | La unidad de contenido es `pattern.yaml` con topología abstracta compartida |
| D2 | **Cada claim con fuente oficial** | `SourceUrl` solo acepta dominios oficiales; `sources.min(1)`; lychee en CI |
| D3 | **Contenido fechado y revisado** | `verified_at` obligatorio; badge en UI; workflow semanal abre issue de frescura y de cola de revisión; `verified_by` y una revisión externa por nube para publicar (lo exige el validador) |
| D4 | **IaC que compila y es seguro** | fmt + validate + `terraform test` (mock) + tflint + checkov en cada PR |
| D5 | **Neutral** | Guía editorial "sin ganador"; CODEOWNERS por nube (ver §6) |
| D6 | **Español primero, bilingüe** | `Localized.es` obligatorio; `en` con fallback visible |
| D7 | **Abierto y reutilizable** | Código MIT, contenido CC BY-SA, dataset `/api/v1/*.json` |
| D8 | **$0 y sin credenciales** | Sitio 100% estático en Vercel (antes GitHub Pages, ver ADR 0006); nada se conecta a nubes |

---

## 2. Arquitectura (decidida en Fase 0)

```
content/ (YAML + .tf)  ──►  src/lib/schema.ts (Zod)  ──►  src/lib/content.ts (validación cruzada)
                                                             │
                     ┌───────────────────────────────────────┼─────────────────────────┐
                     ▼                                       ▼                         ▼
           pnpm validate (CI)                 Astro build (SSG, ELK → SVG)     /api/v1/*.json
                                                             │
                                                             ▼
                                                   Vercel (estático)
```

Decisiones registradas en [`docs/adr/`](./adr/):
[0001 content-as-code](./adr/0001-content-as-code.md) ·
[0002 Astro estático](./adr/0002-astro-static-site.md) ·
[0003 diagramas en build time](./adr/0003-build-time-diagrams.md) ·
[0004 pipeline de calidad de IaC](./adr/0004-iac-quality-pipeline.md).

---

## 3. Fases

### Fase 0 — Fundaciones ✅ (cerrada 2026-10-06)

**Objetivo:** que agregar contenido sea seguro y repetible antes de escalar contenido.

| Entregable | Estado |
|---|---|
| Schema de contenido (Zod) + validación cruzada + validador CLI con anotaciones de GitHub | ✅ |
| Diccionario hub-and-spoke: 9 capabilities, incluido un `gap` real (data perimeter en AWS) | ✅ |
| Patrón de referencia real en 3 nubes: **Ingesta privada de objetos con TTL** (17 gotchas con fuente) | ✅ |
| 3 módulos de Terraform (azurerm 5.8, aws 6.67, google 8.6) con 14 `terraform test` sin credenciales | ✅ |
| Checkov: 0 fallas; cada skip justificado en el código | ✅ |
| Sitio: home, comparador (6 pares + vista de 3), diccionario, es/en, dark mode, mobile | ✅ |
| Diagramas SVG en build time con layout idéntico entre nubes | ✅ |
| Dataset abierto `/api/v1/patterns.json` y `/api/v1/capabilities.json` | ✅ |
| CI: contenido, typecheck, tests, build, matriz de Terraform, tflint, checkov, links | ✅ |
| Deploy a GitHub Pages + rebuild semanal; workflow de frescura; Renovate | ✅ |
| Docs: CONTRIBUTING, modelo de contenido, ADRs, licencias, templates de issue/PR | ✅ |

**Criterio de salida:** CI verde en `main` con 1 patrón real. → Pendiente de la primera corrida en GitHub
(ver §7, "Pendientes de Fase 0").

### Fase 1 — MVP de contenido ✅ (cerrada 2026-10-06)

**Objetivo:** suficiente profundidad para que el lanzamiento tenga sustancia y cubra las 3 nubes.

| ID | Tarea | Estado | Resultado |
|---|---|---|---|
| F1-01 | Patrón **Web API privada Zero Trust** | ✅ | ACA interno + PG Flexible solo Entra · ECS Fargate + ALB interno + RDS IAM auth · Cloud Run internal + Cloud SQL IAM. 16 gotchas, 14 tests |
| F1-02 | Patrón **Worker asíncrono con escala a cero** | ✅ | ACA Jobs + Service Bus (KEDA con identidad) · Lambda + SQS · Cloud Run + Pub/Sub push. 12 gotchas, 13 tests |
| F1-03 | `pnpm new:pattern <slug> [capability...]` | ✅ | Genera YAML draft + 3 módulos con tests que ya validan |
| F1-04 | OG image por comparación | ✅ | satori + resvg en build: 42 imágenes (3 patrones × 7 vistas × 2 idiomas) + home |
| F1-05 | Búsqueda estática | ✅ | Pagefind, índice por idioma; indexa la vista de 3 nubes, diccionario y metodología (sin HCL ni badges) |
| F1-06 | Diccionario | ✅ | 26 capabilities (antes 9), categorías nuevas `governance` y `observability` |
| F1-07 | Deep links a gotchas | ✅ | Botón 🔗 que copia `…/#<nube>-<gotcha>` |
| F1-08 | Página "Cómo verificamos" | ✅ | Fuentes aceptadas (desde el schema), frescura, checks de CI, limitaciones |
| F1-09 | Traducción EN | ✅ | Todo el contenido nuevo es bilingüe (0 warnings de traducción) |
| F1-10 | Budget de Lighthouse en CI | ✅ | ≥ 0.9 perf / ≥ 0.95 a11y; hoy 100 en las 4 categorías y 4 páginas |

**Criterio de salida:** 3 patrones × 3 nubes publicados, todos los gotchas con fuente y < 90 días, OG images
funcionando, CI verde. → 45 gotchas verificados el 2026-10-06; CI pendiente de la corrida del PR.

**Lo que encontró el pipeline en esta fase** (el valor de validar de verdad):
- azurerm 5 cambió `azurerm_private_dns_a_record` (ahora `private_dns_zone_id`); `validate` lo detectó.
- Lighthouse marcó contraste insuficiente en 5 colores de severidad y en los chips de AWS/GCP; se corrigió la
  paleta clara.
- checkov exige PostgreSQL 18 en Cloud SQL; se mantuvo 17 en las 3 nubes con el skip justificado.

### Fase 2 — Lanzamiento (preparada 2026-10-06)

Kit completo en [`docs/launch/`](./launch/). Lo que queda son acciones del mantenedor (publicar, configurar
el repo); el checklist está en [`docs/launch/README.md`](./launch/README.md).

| ID | Tarea | Estado | Resultado |
|---|---|---|---|
| F2-01 | Validar nombre | ✅ | Renombrado a **Letra Chica**: "Cloud Rosetta" colisiona con dos repos de GitHub (uno con el mismo concepto) y la marca "Rosetta Stone". Dominio: a verificar por el mantenedor |
| F2-01b | Nombre más simple | ✅ | Renombrado a **Nube a Nube** (dic. 2026): dice qué hace (pasar de una nube a otra) sin depender del juego de palabras. En la UI, "letra chica" pasa a "advertencias". Las claves de `localStorage` conservan el prefijo `letra-chica:` para no borrar el progreso guardado. Pendiente del mantenedor: renombrar el repo y el proyecto de Vercel (GitHub redirige los links viejos) |
| F2-02 | Post de expectativa | ✅ borrador | 2 variantes en `launch/linkedin.md` |
| F2-03 | Lanzamiento: LinkedIn, Show HN, Reddit | ✅ borrador | `launch/linkedin.md`, `launch/show-hn-y-reddit.md` |
| F2-04 | Post de letra chica con copy corregido | ✅ borrador | Peek-Lock = at-least-once; 2 variantes |
| F2-05 | Serie "Gotcha de la semana" | ✅ | 12 semanas generadas desde el contenido con `pnpm launch:weekly` |
| F2-06 | 10 `good first issue` | ✅ | Re-verificación, traducción y capabilities |

**Criterio de salida:** primer PR externo abierto.

### Fase 3 — Comunidad y aprendizaje (en curso, desde 2026-10-06)

| ID | Tarea | Estado | Resultado |
|---|---|---|---|
| F3-01 | **Modo quiz** a ciegas | ✅ | `/practice/`: el gotcha con nombres de producto tapados en build time (`src/lib/mask.ts`), el usuario adivina la nube; test que garantiza que ningún gotcha deja ver la marca |
| F3-02 | Flashcards por examen | ✅ | Mismo `/practice/`, filtro por examen (`?exam=AZ-104`), "la sabía / repasar" |
| F3-03 | Página por examen | ✅ | `content/exams.yaml` con estado derivado de `retires_on` (vigente → se retira → retirado). Re-etiquetado: AZ-500 → SC-500, AZ-204 → AI-200, SCS-C02 → SCS-C03. `/exams/`, `/exams/<código>/` y `/api/v1/exams.json` |
| F3-04 | 5 patrones nuevos | 🟡 2 publicados, 6 en borrador | ✅ **OIDC CI/CD → nube** (15 gotchas) · ✅ **DNS privado híbrido** (14 gotchas) · en borrador, a la espera de revisión humana: hub-and-spoke (#15), secretos (#16), egress/NAT (#17), guardrails preventivos, auditoría centralizada y CDN con origen protegido |
| F3-05 | Reviewers de AWS y GCP | 🟡 | Convocatoria en #18; falta difundirla en AWS UG y GDG LATAM |
| F3-06 | Hacktoberfest | ✅ | 13 issues con `hacktoberfest` + [guía](HACKTOBERFEST.md). Topics y descripción del repo ya aplicados |

### Fase 4 — Plataforma (en curso, desde 2026-10-06)

**Primera entrega (✅):** F4-01 MCP server · F4-02 dataset versionado + `llms.txt` · F4-10 "Qué cambió" +
feed Atom · F4-11 copiar como Markdown · F4-12 reportar desactualizado · F4-17 repetición espaciada +
gotcha del día.

**Tercera entrega (✅):** F4-16 diccionario de conceptos (7 conceptos con caveats y fuentes) · F4-15 mapa de
recursos Terraform (29 entradas, 130 referencias validadas en CI contra el schema de azurerm, aws y google). El
MCP server suma `explain_concept` y `terraform_equivalent`.

**Cuarta entrega (✅):** F4-13 checklist de migración (`/migrate/`: origen → destino → patrones; mapeo de
roles, notas "venís de", letra chica del destino con fuente, recursos Terraform y costo; tildes en
`localStorage`, export a Markdown y PDF por impresión) · F4-14 generador de ADR (`/adr/`: MADR 4 con las tres
implementaciones como opciones, pros y contras derivados del contenido y la letra chica citada). Ambas 100%
client-side, sin contenido nuevo.

**Quinta entrega (✅):** F4-03 precios de lista (24 meters en eastus · us-east-1 · us-east1; Azure Retail
Prices y AWS Price List por API, GCP por Billing Catalog si hay key y si no manual desde el SKU explorer
oficial; workflow semanal que abre PR; piso mensual por patrón y nube en la sección de costo, el ADR y el
checklist) · F4-05 matriz de decisión (`/decide/`: cola, PostgreSQL y DNS híbrido; 16 opciones con
cumplimiento por requisito, fuente y piso mensual).

**Sexta entrega (✅):** F4-18 widgets embebibles (`/embed/gotcha/…` y `/embed/compare/…`: sin JS, noindex,
atribución CC BY-SA y link de vuelta; botón "Embeber" que copia el `<iframe>`) · F4-19 PWA (manifest, íconos
generados del favicon, service worker sin dependencias: red primero para páginas, caché para assets con hash
y "Guardar para usar sin conexión", que baja patrones, práctica, exámenes, diccionario y decisiones con sus
CSS/JS). El MCP server suma `cost_floor` y `decision_matrix`.

**Segunda entrega (✅):** F4-22 isla interactiva del diagrama · F4-09 "Mi nube". Schema nuevo: `roles` por
gotcha (los 74 etiquetados), `equivalence` y `from` por binding, `paths` por patrón. F4-09 usa solo
`localStorage`: no agrega medición, así que F4-21 sigue abierta como decisión independiente.

**Orden propuesto para lo que falta:**

1. ~~**F4-22** + **F4-09**~~ (hechos).
2. ~~**F4-16** + **F4-15**~~ (hechos).
3. ~~**F4-13** + **F4-14**~~ (hechos).
4. ~~**F4-03** + **F4-05**~~ (hechos).
5. ~~**F4-18** + **F4-19**~~ (hechos).

Lo que sigue depende de las decisiones de abajo.

**Decisiones del mantenedor (bloquean su ítem):**

- **F4-21** medir retención: ✅ decidido el 2026-10-24: solo métricas proxy, sin analytics (ver más abajo).
- **F4-03** (hecho con fallback): para precios de GCP por API, crear el secret `GCP_BILLING_API_KEY` (Cloud
  Billing Catalog API); y habilitar "Allow GitHub Actions to create and approve pull requests" para que el
  workflow semanal abra el PR. **F4-04** Infracost sigue pidiendo su API key.
- **F4-20** votación: requiere habilitar GitHub Discussions.
- **F4-06** (sponsor con cuentas sandbox), **F4-07** (riesgo vs. D2) y **F4-08** (CODEOWNER de OCI) siguen
  condicionados.

| ID | Tarea | Notas |
|---|---|---|
| F4-01 ✅ | **MCP server read-only** sobre el dataset: que Claude/Copilot citen gotchas verificados | Sirve el mismo JSON; $0 |
| F4-02 ✅ | `llms.txt` + dataset versionado (`schema_version`) | |
| F4-03 ✅ | **Pricing job** semanal: Azure Retail Prices API, AWS Price List, GCP Billing Catalog → "piso mensual" por patrón/región | Build time, nunca runtime |
| F4-04 | Alternativa: Infracost en CI sobre los módulos | Requiere API key gratuita como secret de CI |
| F4-05 ✅ | **Matriz de decisión**: requisitos (private-only, scale-to-zero, FIFO) → SKUs que lo cumplen + piso de costo | |
| F4-06 | (Opcional, con sponsor) deploy real nightly en cuentas sandbox vía OIDC + destroy | Fuera del sitio; solo CI |
| F4-07 | (Opcional) "Traducí mi Terraform" con IA, **solo BYOK client-side** y siempre con los gotchas curados al lado | Riesgo de alucinaciones vs. D2 |
| F4-08 | OCI como cuarta nube | Solo si hay CODEOWNER de OCI |
| F4-09 ✅ | **"Tu nube de origen"**: el usuario elige Azure/AWS/GCP una vez y el contenido se explica desde ahí ("venís de Azure: es como Private Endpoint, pero…") | Preferencia en `localStorage`, sin cuentas (D8). Requiere un campo opcional `from_<nube>` por binding |
| F4-10 ✅ | **"Qué cambió"**: changelog de gotchas creados, corregidos o re-verificados, con diff de texto, + feed RSS/Atom | Build time desde el historial de git y `verified_at`; es la excusa honesta para volver cada semana |
| F4-11 ✅ | **"Copiar como Markdown"** en cada gotcha y comparación (texto + fuente + `verified_at` + link) | Para pegar en PRs, ADRs y tickets; cada pegada es un link entrante (métrica §5) |
| F4-12 ✅ | **"Reportar desactualizado"** en cada gotcha → abre `stale-gotcha.yml` con `location` precargado | Los issue forms aceptan precarga por query param (`?template=…&location=…`); baja la fricción para contribuir |
| F4-13 ✅ | **Checklist de migración**: origen → destino → patrón = lista de gotchas a validar, exportable a Markdown/PDF | Uso directo en preventa y kick-off de migraciones; reutiliza los gotchas, sin contenido nuevo |
| F4-14 ✅ | **Generador de ADR** desde la comparación: decisión, alternativas descartadas, gotchas citados con fuente | Plantilla MADR; 100% client-side |
| F4-15 ✅ | **Mapa de recursos Terraform** `azurerm_*` ↔ `aws_*` ↔ `google_*`, curado, con marca "no es 1:1" | Nuevo tipo de contenido con schema y fuente obligatoria; es la alternativa verificada a F4-07 |
| F4-16 ✅ | **Diccionario de conceptos** (no servicios): jerarquía de recursos (tenant/MG/subscription/RG · org/OU/account · org/folder/project), regiones y zonas, modelo de identidad | Donde más se confunde quien salta de nube; mismo formato hub-and-spoke que capabilities |
| F4-17 ✅ | **Repetición espaciada** (Leitner) + "gotcha del día" sobre las flashcards de F3-02 | Progreso en `localStorage`; genera hábito diario sin login |
| F4-18 ✅ | **Widgets embebibles**: card de gotcha o comparación para blogs y Notion | Snippet `<iframe>`/HTML estático con link de vuelta; respeta CC BY-SA (atribución incluida) |
| F4-19 ✅ | **PWA offline** (service worker + manifest) | Estudiar desde el celular sin conexión; sitio ya es estático |
| F4-20 | **Votación del próximo patrón** con reacciones en GitHub Discussions, visible en el sitio | El ranking se lee en build time; la comunidad empuja el roadmap |
| F4-21 | **Decisión: medir retención** sin romper "sin trackers": Cloudflare Web Analytics (sin cookies, sin perfilado) o solo métricas proxy (suscriptores RSS, tráfico de GitHub, descargas del dataset) | Decide el mantenedor antes de F4-09; si se adopta, actualizar README y D8 | **Decidido (2026-10-24): solo métricas proxy.** El "sin trackers, $0" es un diferencial (D8) y sin tráfico que lo justifique no vale romperlo. Se miran las estadísticas de tráfico de GitHub (vistas, clones, referrers), estrellas, forks y PR/issues externos. Se revisa si el proyecto llega a ~1.000 estrellas (el benchmark de la sección 5) o si aparece una pregunta que las métricas proxy no puedan responder.
| F4-22 ✅ | **Isla interactiva sobre el diagrama ELK**: hover/foco traza rol o conexión; click fija un panel con bindings por nube y gotchas del tramo; recorridos predefinidos (escritura, token, expiración, perímetro); contador de gotchas por rol; equivalentes parciales punteados. En mobile: tap expande el rol inline | Encima del mismo layout de ADR-0003, sin LLM ni dependencia nueva. Requiere schema: `role` opcional por gotcha y `equivalence: full \| partial \| none` por binding (validación cruzada en `content.ts`) |
| F4-23 ✅ | **Juegos 3D** en `/play/`: Enrutador, Migración, Guardia 3 AM y Terminal, con personaje en tercera persona, objetos para agarrar y llevar, y 3 niveles por juego. Controles táctiles en mobile y modo accesible por botones | Three.js r128 (dependencia `three`, ~700 KB minificado, solo se carga en `/play/`) y assets CC0/MIT en `public/assets/3d/` (ver `docs/ASSETS.md`). Código en `src/scripts/play/games.js`. Interfaz en es/en (`src/scripts/play/strings.js`, con test de paridad). Game feel: sacudón por trauma, hitstop, kick de FOV, puntos flotantes, squash & stretch, coyote time y buffer de salto, y Nubi, la nube que acompaña al personaje y reacciona a aciertos y errores. Música de fondo generativa por juego (Web Audio, sin archivos) que suma capas con cada nivel, y pantalla de Ajustes: volumen de música y efectos, sensibilidad e inversión de cámara, efectos de cámara, vibración y calidad gráfica. Pendiente: comprimir glTF |
| F4-24 ✅ | **Guía "Vengo de…"** (`/guide/azure/`, `/aws/`, `/gcp/`): las 15 equivalencias del día a día, los conceptos que cambian de base y las 10 trampas que más duelen, con fuente; filtro por nube destino y copia en Markdown | Ranking en `src/lib/guide.ts`: severidad, si compara con la nube de origen y si es del mapa; con dos destinos se alternan. Sin contenido nuevo: todo sale del dataset publicado |
| F4-25 ✅ | **Capa de aprendizaje**: cada jugada explica el porqué con links a la arquitectura, al diccionario y a la fuente; repaso espaciado (lo fallado vuelve primero); foco en "Mi nube" (prioriza las otras nubes y las advertencias que comparan con la tuya); progreso y medallas por nube (bronce 25%, plata 50%, oro 80%, compartibles); repaso del día de 5 advertencias con racha; "Tu ruta multinube" de 4 pasos en la portada | Lógica pura con tests en `src/lib/learning.ts` y `src/lib/route-client.ts`. Todo en localStorage (prefijo `nube-a-nube:`), sin cuentas ni trackers |
| F4-26 ✅ | **Juegos, segunda pasada**: personaje propio (sin modelo descargado) y Nubi, la nube compañera que habla; tutorial jugable de 4 pasos la primera vez en cada juego (sin presión del nivel mientras dura, se puede saltar y repetir desde Ajustes); 0 a 3 estrellas por partida guardadas en la tarjeta; partículas suaves con onda expansiva; cámara automática que sigue al personaje (prendida por defecto en táctil, configurable) y festejo al pasar de nivel. |
| F4-27 ✅ | **Prueba de humo de los juegos en CI** (`pnpm smoke:play`, job `play-smoke`): Chromium headless con WebGL por software arranca los 4 juegos en `/es/play/` (desktop) y `/en/play/` (mobile táctil), mueve al personaje, usa una acción accesible y falla ante errores de consola o requests 4xx/5xx. Encontró el cartel "Nivel N" sin traducir en inglés (corregido). |
| F4-28 ✅ | **Joystick y accesorios**: soporte de gamepad (Gamepad API, mapeo estándar: stick izquierdo o cruceta para moverse, stick derecho para la cámara, A salta, X/B acción, Start pausa, A empieza o reanuda desde los menús). Accesorios del personaje que se desbloquean con el total de estrellas de los 4 juegos (bufanda 3★, antena con luz 6★, capa 9★, traje dorado 12★); se eligen en Ajustes, cambian en vivo y la pantalla final avisa cuando se desbloquea uno. |
| F4-29 ✅ | **Tiempos por nivel y alto contraste**: récord de tiempo por nivel y por juego (tiempo de juego real, sin pausas ni carteles; los niveles con tutorial no cuentan), con la tabla de la partida en la pantalla final. Modo de alto contraste en Ajustes, prendido por defecto con `prefers-contrast: more`: sin niebla ni bloom, más luz ambiente, anillo bajo el personaje, marca negra y amarilla bajo todo lo que se puede agarrar y paneles del HUD sólidos con borde. |
| F4-30 ✅ | **Dificultad y logros**: dificultad en Ajustes (Relajada ×1,5 de tiempo y ×0,72 de velocidad; Desafiante ×0,8 y ×1,25) aplicada a los tiempos límite de Guardia y Terminal, a la cinta del Enrutador y a las plataformas de Migración; los récords de tiempo por nivel se guardan aparte por dificultad. Panel de 8 logros (primera partida, los 4 juegos, 3 estrellas, nivel en menos de 15 s, 3 estrellas en Desafiante, las 12 estrellas, 10 gotchas dominados, jugar con joystick) con aviso al desbloquear. |
| F4-31 ✅ | **Inicio según tu nube**: "¿De qué nube venís?" en el hero (mismo estado que Preferencias) con halo, acento, CTA y línea de advertencias en el color de esa nube; mini diccionario de tu nube; traductor rápido de servicios con equivalentes y "dónde se rompe"; elegir la nube completa el paso 1 de la ruta (+1); patrones ordenados por lo que más cambia desde tu nube (seguridad e IAM pesan doble) con "Acá te vas a tropezar"; últimos cambios verificados desde git. |
| F4-32 ✅ | **Navegación sin recarga visible**: view transitions entre páginas (`@view-transition`): el header queda fijo, la pastilla de la pestaña activa se desliza a la nueva y el contenido entra con un fundido; precarga al pasar el mouse (`prefetch`). Respeta `prefers-reduced-motion`; en navegadores sin soporte navega como antes. |
| F4-33 ✅ | **Pasada de legibilidad y bugs en los juegos**: carteles 3D más grandes y cortos (paquetes, tickets, carteles de Migración, etiquetas holo) con el texto completo en el aviso superior al acercarte o cargar; en celular la cámara del Enrutador y Terminal se aleja para que entre el escenario; botones táctiles que no desbordan; Terminal ya no acepta un segundo token (ni corre el reloj) entre respuesta y próxima pregunta. Verificado con un bot que juega los 4 juegos completos en escritorio y celular. |
| F4-34 ✅ | **Desafío del día, "por qué" en el juego y etiquetas que no tapan**: botón *Desafío del día* en cada juego (advertencias elegidas con una semilla por fecha y juego: las mismas para todos, en Normal), récord del día y logro *Cita diaria*; al errar, la explicación aparece dentro del canvas unos segundos y *Leer más* pausa y la muestra entera con sus links; las etiquetas holo se atenúan cuando quedan pegadas a la cámara. |
| F4-35 ✅ | **Práctica con lo fallado y estadísticas**: al terminar, *Practicar lo fallado* arranca una partida que sirve primero las advertencias que erraste (en Migración, sus capacidades) y no cuenta para récords, estrellas ni logros de partida; la pantalla final muestra los aciertos por nube de la partida; partidas y porcentaje de aciertos acumulados por juego en el inicio del juego y en la tarjeta si todavía no hay récord. | Todo en localStorage (`gstat`), sin cuentas. Verificado con el bot que juega los 4 juegos y una prueba de la práctica en escritorio y celular. |
| F4-36 ✅ | **Pistas**: una por nivel en cada juego (botón *Pista* en el HUD, tecla H o botón Y del joystick) que cuesta 100 puntos y Nubi la dice en el canvas: en Enrutador late el portal correcto del paquete que llevás (o del próximo), en Migración el pedestal equivalente, en Guardia se ilumina el escritorio del equipo del incidente más urgente y en Terminal se van las respuestas incorrectas menos una. El globo de Nubi pasa a fondo oscuro (el blanco se lavaba con el bloom de Guardia). | Verificado en los 4 juegos en escritorio y celular, más el bot que juega los 4 completos. |
| F4-37 ✅ | **Pasada de diseño del sitio**: nueva página de patrones (`/patterns/`) con búsqueda, orden por ruta/advertencias/costo/A-Z, filtros por tag y barras de advertencias por nube; en cada patrón el problema queda siempre visible como callout, la barra pasa a control segmentado + botón de intercambio + menú *Llevalo a…* (hoja inferior en celular) y el diagrama avisa cuando se puede deslizar. Diccionario con barra fija de búsqueda, chips por categoría y vista compacta; guía con vista previa de equivalencias y conteo de trampas; matriz de decisión como tarjetas con requisitos y piso por nube; exámenes con filas enteras clickeables; práctica con panel de avance (dominio por nube, pendientes de repaso, racha). Además: tabs con degradé al desbordar, subrayado de links más suave, overlays de los juegos sobre panel oscuro y tarjetas de la portada en carrusel en celular. | Capturas en escritorio, tablet y celular, claro y oscuro; `check`, `test`, `validate`, `build` y el smoke de los juegos. |
| F4-38 ✅ | **Gira multinube**: botón *Gira multinube* en la pantalla de inicio de cada juego que encadena el nivel 1 de los 4 juegos (Enrutador → Migración → Guardia → Terminal) sin volver al menú: entre juego y juego muestra el puntaje acumulado y el detalle por juego (*Seguir con…* o *Dejar la gira*), y al final el total, qué niveles superaste, los aciertos por nube de toda la gira, lo aprendido y la lista de repaso unificada. Récord de gira propio (no toca récords ni estrellas de cada juego), logro *Gira completa* y resultado para copiar. Cambiar de juego a mitad de la gira la cancela. De paso: "1 partidas" → "1 partida" en las tarjetas. | Bot que juega la gira completa (los 4 juegos cortan en el nivel 1 y suman), modo normal sigue con 3 niveles, cancelación al cambiar de juego, captura en celular; el smoke de CI suma un paso que arranca la gira. |
| F4-39 ✅ | **Pasada de UI con criterios de tasteskill** (skill pública de diseño, aplicada solo en lo que corresponde a un sitio de referencia): texto de lectura a 7:1 de contraste (`--c-muted` #515154; texto sobre fondo invertido #b5b5ba); movimiento con un solo ease sin rebote (botón sube 1 px y se hunde al presionar, tarjeta sube 2 px con sombra suave, flecha 3 px); anillo de foco en los nodos del diagrama; *Saltar al contenido*; 44 px de alto en lo que se toca en celular (footer, tabs, chips, íconos del patrón); sin scroll lateral a 320 px (ruta de la home y orden de patrones); control segmentado del patrón en su propia fila en celular; respuestas de Practicar con un solo estilo de botón y la nube en un punto de color; el degradé del hero y del logo pasa de índigo a azul. | Checker `consistency.mjs` de la skill antes y después (contraste, estilos de botón, scroll lateral y skip link pasan); capturas en celular. Las reglas de landing (una sección por pantalla, fotos, efectos) no aplican a este sitio. |

F4-09 a F4-22 apuntan a **uso recurrente**: que el sitio entre en el trabajo diario (PRs, ADRs,
migraciones), en el estudio (repetición espaciada) y tenga novedades reales (changelog). Ritmo sugerido:
una feature chica por mes junto con el patrón mensual, en lugar de lanzar todo junto.

---

## 4. Guía editorial (resumen; completa en CONTRIBUTING)

1. **Un gotcha = un hecho verificable + su consecuencia + qué hacer.** Sin adjetivos de marketing.
2. **Sin ganador.** Si una nube es más barata en un punto, decí qué cuesta en otro.
3. **Fuente oficial obligatoria.** Blogs y foros sirven para descubrir, no para respaldar.
4. **Comparar lo comparable.** Mismo motor, mismo tier de red, mismo nivel de aislamiento.
5. **Nada de datos de clientes, tenants, suscripciones o cuentas reales** en ejemplos, issues ni capturas.

---

## 5. Métricas (revisión mensual)

| Métrica | Objetivo a 6 meses | Por qué |
|---|---|---|
| Contribuidores externos con PR mergeado | ≥ 10 | Señal de proyecto vivo |
| Gotchas con `verified_at` < 180 días | ≥ 90 % | D3 |
| Patrones en 3 nubes | ≥ 12 | Profundidad |
| Links entrantes desde docs/blogs/PRs de terceros | creciente | "Ser la referencia" |
| Estrellas | ~1k (benchmark: Cloud-Product-Mapping) | Vanity, pero sirve para distribución |

---

## 6. Gobernanza

- **CODEOWNERS por nube** (`.github/CODEOWNERS`): un reviewer con experiencia real por proveedor. Hasta
  tener AWS y GCP, el mantenedor revisa todo y lo declara en el README.
- **Licencias:** código MIT ([`LICENSE`](../LICENSE)); contenido CC BY-SA 4.0 ([`LICENSE-CONTENT.md`](../LICENSE-CONTENT.md)).
- **Marcas:** sin logos oficiales; solo nombres y colores genéricos ([`NOTICE.md`](../NOTICE.md)).

---

## 7. Pendientes de Fase 0 (requieren acción en GitHub)

| Pendiente | Quién | Cómo |
|---|---|---|
| Primera corrida de CI en GitHub | Mantenedor | ✅ Verde en PR #1 |
| Versiones de plugins de tflint | CI / Renovate | ✅ Pasaron en la primera corrida; Renovate las mantiene |
| Hosting en Vercel | Mantenedor | ✅ Proyecto creado (`cloud-rosetta-stone.vercel.app`). Falta: env `VERCEL_DEEP_CLONE=true` y secret `VERCEL_DEPLOY_HOOK_URL` para el rebuild semanal |
| Instalar la GitHub App de Renovate | Mantenedor | https://github.com/apps/renovate |
| Crear labels `freshness`, `good first issue`, `dependencies`, `terraform` | Mantenedor | El workflow de frescura usa `freshness` |
| Habilitar *private vulnerability reporting* | Mantenedor | Settings → Security (lo referencia SECURITY.md) |
| Habilitar Discussions | Mantenedor | Settings → General → Features (lo referencia el template de issues) |

---

## 8. Riesgos vivos

| Riesgo | Señal temprana | Mitigación |
|---|---|---|
| Contenido desactualizado | Issue de frescura crece | Issues `good first issue` de re-verificación; badge visible |
| Sesgo pro-Azure | Feedback de la comunidad AWS/GCP | CODEOWNERS por nube, guía "sin ganador" |
| Breaking changes de providers | PR de Renovate en rojo | Es el sistema funcionando: el PR rojo indica qué snippet actualizar |
| Bus factor = 1 | Un solo mergeador | Contenido en YAML simple + docs de contribución + co-maintainers en Fase 3 |
| Colisión de nombre | — | F2-01 antes de cualquier post |
