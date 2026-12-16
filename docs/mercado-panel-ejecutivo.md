# MERCADO: diseño del panel ejecutivo y contrato de datos

Estado: propuesta de diseño y diagnóstico de la implementación actual (7 de diciembre de 2026). La revisión y conexión de fuentes externas es la siguiente etapa. Este documento no certifica los valores de los informes de origen.

## Decisión de visualización

Usar **Recharts**, ya instalado en el portal, para los gráficos interactivos. `LineChart`, `Tooltip`, `Brush` y `ResponsiveContainer` cubren lectura de series, detalle por punto, exploración temporal y adaptación al ancho disponible. Mantener los datos y cálculos fuera del componente del gráfico. La visualización SVG propia de `MarketTrendChart.tsx` sirve como prototipo, pero hoy solo ofrece el valor de cada punto en un `<title>` y no tiene zoom ni lectura cruzada. No agregar una segunda librería antes de que aparezca una necesidad que Recharts no cubra.

Diseño compartido para las dos vistas:

1. **Encabezado ejecutivo:** título, fecha de último dato válido, cobertura temporal, fuente y estado de actualización.
2. **Lectura del corte:** dos o tres indicadores calculados desde el filtro activo, con unidad y período explícitos. Si falta un dato, mostrar «Sin dato» y nunca convertirlo en cero.
3. **Gráfico principal:** una comparación a la vez, tooltip con fecha, valor, unidad, serie y estado; línea de cero cuando hay variaciones; indicadores de datos faltantes y de corte provisional. Selector de serie visible y accesible por teclado.
4. **Contexto:** notas ejecutivas e informe de origen separados del cálculo. Las notas editoriales deben llevar fecha y período propio; si el usuario cambia el filtro, no deben parecer conclusiones calculadas para el nuevo corte.
5. **Detalle y salida:** tabla compacta con los puntos que alimentan el gráfico. Descarga de ese mismo corte para perfiles autorizados. Modo presentación de pantalla completa con el mismo estado de filtros y una lámina por conclusión, sin ampliar el acceso a datos.

```text
MERCADO / VISTA                                      Actualizado · fuente
Título y pregunta ejecutiva                          [Presentar] [Descargar]
[Indicador o canal] [Métrica] [Serie] [Horizonte]    [Restablecer]
┌ Último dato ──────────┐ ┌ Comparación ───────┐ ┌ Cobertura ────────┐
└───────────────────────┘ └─────────────────────┘ └───────────────────┘
┌ Gráfico principal · tooltip · fuente y estado ───────────────────────┐
└───────────────────────────────────────────────────────────────────────┘
[Lectura ejecutiva fechada]     [Tabla de puntos y metodología]
```

### Macroeconomía e IPoM

El primer nivel muestra una serie destacada y sus cinco opciones de indicador: IPC, M1, DTC Forus, Imacec y Ocupados. Los controles son **indicador**, **medida** (nivel o variación reportada) y **horizonte** (12, 36 meses o toda la historia). Un intervalo de fechas personalizado puede añadirse después de validar las fechas de cada fuente. El último valor se calcula desde el último punto válido **de la serie seleccionada**; su fecha se muestra junto al valor. No superponer niveles de unidades distintas. Si se comparan variaciones de varias series, usar la misma definición de variación y dejarla explícita.

La lectura del IPoM funciona como bloque editorial fechado, con cinco temas y páginas del informe. Separar proyecciones del Banco Central de datos observados. La selección de indicador puede destacar el tema relacionado, pero no altera el texto ni los valores del IPoM.

### Mercado Retail · CNC

El primer control elige **canal**: online o tiendas RM. Dentro de online, elegir **índice nominal** o **participación online**; dentro de tiendas RM, elegir **ventas presenciales** o **locales equivalentes**. Luego elegir **categoría/serie** y **período**. Cada combinación muestra un solo gráfico principal, un indicador de último dato y una tabla de puntos. La fuente y la página del PDF cambian con el gráfico activo.

No comparar en el mismo eje índice nominal, participación y variación real. No sumar porcentajes de categorías. Los titulares actuales de calzado y vestuario online (+9,9 % y +20,7 %) son cifras del 2T26, pero no forman parte de los arreglos de puntos graficados; deben entrar al modelo de datos con su métrica y período antes de volverse tarjetas filtrables. La fecha de un informe y la de cada observación se almacenan por separado.

## Dimensiones y granularidad actuales

| Vista | Granularidad de un punto | Dimensiones disponibles | Medidas y unidad | Cobertura observada en el código/archivo |
| --- | --- | --- | --- | --- |
| Macro: `macro-source.csv` | Un mes × indicador | Mes, indicador, tipo de medida | Nivel (unidad propia de la serie), variación reportada (%) | El parser usa columnas distintas para IPC y las otras cuatro series. M1, DTC Forus, Imacec y Ocupados tienen fechas desde 01/2020; la tabla contiene fechas hasta 08/2026. La disponibilidad efectiva varía por serie y medida. |
| IPoM | Una afirmación editorial × tema × edición | Edición del informe, tema, página, naturaleza (observado/proyección), horizonte proyectado | Valor citado y texto de implicancia | El componente fija la edición septiembre de 2026 y cinco temas. No es una serie histórica. |
| CNC online | Un trimestre × métrica × serie | Trimestre, métrica, serie, canal online, informe/página | Índice nominal (base promedio 2024 = 100) o participación (%) | 1T24–2T26, diez trimestres. |
| CNC tiendas RM | Un mes × métrica × categoría | Mes, variación de venta total locales o locales equivalentes, categoría (calzado, vestuario, total comercio), Región Metropolitana, informe/página | Variación real anual (%) | Ene–jul 2026, siete meses. El dato de julio de locales equivalentes se identifica como provisional en el texto. |

En `national-source.csv`, que pertenece a otra vista de MERCADO, las columnas `CANAL`, `CATEGORIA` y `MARCA` están vacías. No deben utilizarse para inferir dimensiones de estas dos vistas.

### Diccionario mínimo para la siguiente fuente

Cada observación debe traer: `source_id`, `source_url`, `publication_date`, `retrieved_at`, `period_start`, `period_end`, `frequency`, `geography`, `channel`, `metric_id`, `series_id`, `unit`, `value`, `status` (`final`, `provisional`, `revised`, `missing`), `source_page` y `revision_id`. Una clave única recomendada es `(source_id, metric_id, series_id, geography, channel, period_end, revision_id)`; la vista vigente usa la revisión más reciente validada. Los nombres mostrados al usuario viven en un catálogo de dimensiones, separado de las claves.

Para cada métrica, documentar además fórmula o definición original, base del índice, nominal/real, denominador de porcentajes, tratamiento de revisiones, rezago de publicación y comparabilidad entre períodos. La tabla de temas IPoM necesita `edition_id`, `theme_id`, `page`, `statement_type`, `forecast_horizon` y `editorial_updated_at`.

## Contrato de filtros

- Los filtros solo ofrecen combinaciones con observaciones reales. Al cambiar canal o métrica, una categoría incompatible se restablece a una opción válida y visible.
- Cada KPI, gráfico, tabla, enlace de fuente y exportación usa el mismo conjunto filtrado. El texto editorial fechado se identifica como tal.
- Horizonte de 12/36 meses significa meses calendario desde el último dato **válido de la serie activa**, no 12/36 filas. En CNC, ofrecer 4/8/todos los trimestres o 3/6/todos los meses, según frecuencia. Mostrar el intervalo efectivo.
- Un valor ausente no entra al último dato ni al cálculo de variación. Si no hay puntos válidos, mostrar estado vacío con motivo y conservar los controles. No dibujar una línea atravesando huecos.
- El tooltip, la tabla y la descarga conservan precisión y unidad de origen; el KPI puede redondear para lectura. El período y la condición provisional se muestran en todos.
- Restablecer filtros es una acción única y predecible. Reflejar filtros en la URL para compartir la vista y reproducir el modo presentación, una vez que el contrato de parámetros se estabilice.

### Pruebas de aceptación necesarias

1. Cambiar cada filtro y confirmar que KPI, gráfico, tabla y fuente muestran el mismo período y universo.
2. Probar primera/última fecha, horizonte sin suficientes puntos, mes sin valor, serie con distinta fecha final y cambio entre canal mensual y trimestral.
3. Verificar que un dato provisional se marca y que una revisión de fuente actualiza el punto sin duplicarlo.
4. Comparar una muestra de puntos y el último KPI con el documento de origen. La exportación debe coincidir fila por fila con la tabla filtrada.
5. Probar teclado, tamaños móvil/escritorio y modo presentación. Validar que las acciones ocultas por perfil también se rechazan en servidor.

## Roles y salidas

El código actual concede acceso al menú MERCADO a `ADMINISTRADOR`, `ANALISTA FINANCIERO` y `PLANIFICADOR FINANCIERO`; `COMEX` no tiene ese menú. No existe una capacidad separada para descargar o presentar. Proponer permisos independientes `mercado.ver`, `mercado.descargar` y `mercado.presentar`, asignados en servidor. La matriz de qué rol recibe cada capacidad requiere una decisión de negocio antes de implementarla. La vista previa local no representa autorización productiva.

Matriz sugerida para validación: Administrador (ver, descargar, presentar); Analista Financiero (ver, descargar); Planificador Financiero (ver, presentar). COMEX conserva su acceso actual hasta una decisión explícita. Esta matriz es una propuesta, no un permiso implementado.

**Descarga:** CSV o XLSX del corte filtrado, con hoja de metadatos (fuente, fecha de extracción, filtros, unidades, estado y revisión). Para PDF de presentación, una impresión de láminas mantiene enlaces y citas. **Presentación:** pantalla completa, letra legible, navegación por teclado, título/fecha/fuente en cada lámina, y salida sin perder filtros. No generar una presentación con afirmaciones estáticas que contradigan el corte elegido.

## Evolutivo y fuentes (etapa siguiente)

Hoy Macro consume un CSV protegido bajo `private-data/assets/market`, CNC tiene arreglos numéricos dentro de `RetailCncMarket.tsx`, y los PDF son copias locales. Para un evolutivo, la aplicación debe consultar una fuente externa versionada o una capa de ingestión que preserve originales, fechas de publicación y revisiones. La interfaz debe leer un contrato normalizado, sin importar si la fuente autorizada futura es API, tabla de datos o documento publicado. No cambiar el origen de manera tácita: revisar primero propietario, licencia/acceso, frecuencia, estabilidad, esquema y conciliación de cada serie.

La migración propuesta es: inventario y validación de fuentes → catálogo de métricas y dimensiones → ingestión con historial de revisiones → API de observaciones filtradas → sustitución de CSV/arreglos en las dos vistas → controles de calidad y monitoreo de actualización. Hasta entonces, indicar en pantalla que la vista usa una instantánea local y su fecha de corte.

## Hallazgos que bloquean titulares automáticos hoy

- En el CSV macro, Imacec y Ocupados muestran variación `-100,00%` en 08/2026 mientras el nivel está vacío. Ese par debe tratarse como dato faltante hasta contrastarlo con la fuente.
- El parser macro toma la fecha más reciente entre todas las series para el filtro de historia. Una serie que terminó antes puede quedar vacía aunque tenga datos en su propio horizonte.
- Los valores de CNC y los titulares ejecutivos están codificados en el componente; filtrar un gráfico sin recalcular el titular generaría una contradicción.
- La edición IPoM y los informes CNC actuales tienen fechas fijas. Necesitan metadatos de edición y publicación para evolucionar.

## Referencias técnicas

- Implementación actual: `app/market/MacroeconomicsMarket.tsx`, `RetailCncMarket.tsx` y `MarketTrendChart.tsx`.
- Recharts: https://recharts.github.io/en-US/api/Tooltip/ y https://recharts.github.io/en-US/api/Brush/ (comprobar compatibilidad con la versión instalada antes de migrar el gráfico).
