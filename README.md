# Datos a Punto
Laboratorio local de CSV y TSV UTF-8 de hasta 5 MiB o 100.000 registros. Busca duplicados exactos, campos vacíos y número de columnas incorrecto. Previsualiza 50 filas por página y hasta 12 columnas. Puedes filtrar por incidencia a lo largo de todo el archivo. El filtro de vista no cambia la copia, los totales ni el resumen JSON. Crea una copia sin alterar el original; descarta filas de ancho incorrecto y permite elegir si quitar duplicados o vacíos. Protege celdas que podrían interpretarse como fórmulas, por lo que ciertos valores con signo quedan como texto. No envía archivos a ningún servidor.

Ejecuta `python3 -m http.server 8000 --bind 127.0.0.1` y abre `http://127.0.0.1:8000`. Prueba con `node --test`. [Diseño y mapa de evolución](docs/DESIGN.md).

Antes de descargar, **Filas que no se exportarán** muestra el motivo de cada exclusión, el número de fila de datos (sin encabezado) y la línea original. Las opciones actualizan la vista sin modificar tu CSV. Se listan hasta 20 exclusiones y siempre se indica el total. Las filas con ancho incorrecto se excluyen incluso con las opciones desactivadas.

Prueba en navegador: `python tests/smoke.py` con Playwright y Chromium instalado (o especificado en `CHROMIUM_PATH`).

**Antes y después:** en la salida, puedes recortar los espacios exteriores de los valores sin modificar el archivo original. La vista cuenta las celdas que realmente cambian, muestra hasta 20 ejemplos con su ubicación y explica si la causa fue el recorte o la protección de fórmulas. Los encabezados no se recortan. Los filtros de filas se aplican antes del recorte.

**Diagnóstico por columna:** abre el panel y escribe el número de una columna, incluso si no aparece en la muestra de la tabla. Cuenta los campos vacíos o con valor, los valores literales distintos (exacto hasta 200) y el texto con forma de número, incluidos los enteros con ceros iniciales. Solo se analizan filas con el ancho correcto. No convierte ni modifica los datos.

**Resumen de calidad en JSON:** desde la salida, descarga únicamente los conteos del diagnóstico, las reglas activas y las cantidades de filas y celdas afectadas. No incluye nombres de archivo, encabezados ni contenido de celdas. Los motivos de exclusión se pueden solapar; el total de filas excluidas no las cuenta dos veces. El resumen está disponible aunque no queden filas para descargar como CSV.

### Flujo de diseño del resumen

En Salida, la copia CSV mantiene el botón principal y el resumen JSON tiene un botón secundario nativo; no cambia el foco ni la vista al descargar. El esquema versionado (`version: 1`) mantiene separado el diagnóstico de la tabla original, las reglas y el resultado hipotético. El conteo de celdas cambiadas solo considera lo que llegaría a la copia, incluido el encabezado cuando hay copia. Los motivos son acumulables y el total de exclusiones se calcula por fila. Como el resumen no presenta la tabla, también se permite su descarga cuando la copia queda vacía.

**Formato de la copia:** conserva el separador original o elige coma, punto y coma o tabulación desde Salida. La copia con tabulación lleva extensión .tsv. El diagnóstico y su resumen JSON siguen describiendo el archivo original; los filtros y la protección de celdas se aplican igual en todos los formatos.

**Lista descargable de exclusiones:** guarda un CSV de auditoría con todas las filas que no estarán en la copia (fila de datos, línea de origen y motivos). No incluye contenido, encabezados originales ni nombre del archivo. El filtro de la vista y el delimitador de la copia no la modifican.

**Formato esperado en una columna:** revisa si los valores tienen forma de entero, número simple o fecha ISO (AAAA-MM-DD). La fecha debe existir en el calendario, incluidos los años bisiestos; no convierte otros formatos ni interpreta horas. Los vacíos y las filas con ancho incorrecto quedan fuera del chequeo. Se muestra el total de discrepancias y hasta 20 ubicaciones originales, sin mostrar el valor ni cambiar la copia o el resumen.

**Búsqueda en el diagnóstico:** escribe texto y pulsa Buscar para encontrar filas en cualquier columna. Se combina con los filtros de incidencias, no distingue mayúsculas y conserva los acentos. No cambia la copia ni los archivos de auditoría.

**Auditoría de formato descargable:** tras **Revisar columna**, usa **Descargar discrepancias CSV** para obtener todas las ubicaciones que no cumplen el formato, incluso más allá de la muestra de 20. El CSV solo lleva fila de datos, línea física original, número de columna y formato esperado. No incluye el nombre del archivo, sus encabezados ni valores. Si cambias la selección, ejecuta la revisión de nuevo. Este informe no cambia la copia limpia ni el resumen general.

**Auditoría de celdas modificadas:** en Salida descarga las coordenadas y motivos de todas las celdas cambiadas, hasta 50.000. No incluye valores ni nombres. El encabezado se identifica sin mostrar su texto. El informe no altera la copia; para más cambios usa un extracto más pequeño.
