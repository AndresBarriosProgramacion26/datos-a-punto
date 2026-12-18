# Datos a Punto: banco de trabajo
Tres paneles de izquierda a derecha en el recorrido: entrada → diagnóstico → copia. Cargar ejemplo es secundario; descargar la copia es la acción primaria final. Estados explícitos: sin entrada, cargando, inválido, informe vacío, informe con incidencias y copia sin filas (botón bloqueado). Etiquetas nativas, anuncios cortos y región de tabla enfocables. Fondo #f3f8ff, tinta #102947, azul #406bd0 y jerarquía numérica de laboratorio. Referencia: [patrones de tabla de Carbon](https://www.carbondesignsystem.com/building-blocks/core/components/data-table/guidelines).

Hitos: perfil por columna (tipos esperados definidos por quien importa), informe de qué filas y reglas cambiaron, procesamiento incremental para archivos grandes, evaluación en Android real y con lector de pantalla. El parser y las reglas no dependen de la interfaz.

**Previsualización de limpieza:** opciones → total de filas incluidas → lista de exclusiones → descarga. El total se anuncia al teclado/lector al cambiar opciones, sin mover el foco. La lista de solo lectura muestra hasta 20 filas, con posición lógica, línea física y los motivos aplicables; no repite valores de columnas. Si no hay exclusiones se muestra un mensaje explícito.

**Auditoría de celdas:** Después de las exclusiones, compara solo celdas que llegarán al archivo. Muestra antes y después con espacios visibles, motivos y fila/línea/columna de origen. No se recortan encabezados; pueden aparecer en la auditoría por protección de fórmula. El total es completo y la lista se limita a 20; valores largos se acortan solo en pantalla. Tanto la vista como el CSV usan la misma transformación: recorte opcional primero, protección después.

**Perfil por columna:** abre el plegable de diagnóstico, introduce un índice desde 1 y revisa seis conteos. Los encabezados duplicados o vacíos se distinguen por índice. Las filas de ancho incorrecto se excluyen explícitamente. Se analiza una sola columna por consulta y se guardan hasta 200 valores distintos para limitar memoria; el resto de los conteos sigue siendo exacto. No se muestran muestras de valores ni se modifican los datos durante este paso.

**Resumen descargable:** Salida → botón secundario «Descargar resumen JSON». Incluye diagnóstico, reglas y resultado proyectado con un esquema versionado. No exporta valores ni encabezados y funciona sin copia CSV si se excluyen todas las filas. El texto adyacente explica el solapamiento de motivos; no se mueve el foco ni se añade una pantalla.

**Formato de salida:** tras revisar exclusiones y cambios, elige separador de la copia antes del botón de descarga. La etiqueta y la extensión corresponden a CSV o TSV. El selector comienza en «Igual al original» para cada archivo y no recalcula el diagnóstico ni toca sus valores. Se mantiene el bloqueo si no quedan filas.


**Vista previa paginada:** Diagnóstico → filtrar por estado y avanzar o retroceder por grupos de 50. El filtro se aplica antes de paginar y no cambia diagnóstico, copia ni resumen. Se conservan las líneas originales, incluso después de campos multilínea. Al alcanzar un extremo con teclado, el foco pasa al mensaje de rango; con un archivo nuevo se restablece el filtro.

**Auditoría completa de exclusiones:** botón secundario junto a la muestra de hasta 20. Exporta las ubicaciones y motivos en orden de origen. Se desactiva si no hay exclusiones; funciona si la copia no tiene ninguna fila. El formato de auditoría es siempre CSV separado por comas.

**Comprobación de formato local:** Diagnóstico por columna → índice y formato opcional → Revisar columna. Un anuncio resume valores revisados, vacíos omitidos y discrepancias. La lista muestra hasta 20 posiciones y líneas sin valores. Cambiar de archivo vuelve a «Sin comprobar» y no se modifica la exportación.

**Búsqueda de filas:** un campo nativo con envío por botón o Enter filtra la vista con texto literal; combina con el estado, vuelve a la primera página y anuncia coincidencias o el estado vacío. Limpiar devuelve el foco al campo. No se guarda la consulta ni se usa al exportar.

**Fechas ISO:** en Diagnóstico por columna, el selector permite revisar AAAA-MM-DD según el calendario gregoriano (años 0001–9999). Los vacíos y filas de ancho incorrecto quedan fuera, y la lista muestra solo posiciones originales. No convierte fechas, no guarda un perfil nuevo y no modifica exportaciones.

**Descarga del diagnóstico de formato:** elegir columna y formato → Revisar → anuncio y hasta 20 posiciones → acción secundaria para guardar todas las discrepancias. El informe usa exactamente los mismos predicados y líneas que la vista; solo exporta coordenadas y una etiqueta fija. Queda deshabilitado sin discrepancias, al cambiar la selección o al cargar otra tabla. Verificar teclado y foco, datos multilínea, más de 20 discrepancias, privacidad y copia limpia intacta.

**Auditoría de celdas modificadas:** Salida → previsualización → CSV de fila, línea, columna y motivos. Comparte reglas con la vista, incluye solo celdas que se exportarán y no revela valores ni nombres. Si supera 50.000 cambios no hay CSV parcial: se explica el límite.
