# Datos a Punto
Laboratorio local de CSV y TSV UTF-8 de hasta 5 MiB o 100.000 registros. Busca duplicados exactos, campos vacíos y número de columnas incorrecto. Previsualiza hasta 50 filas y 12 columnas. Crea una copia sin alterar el original; descarta filas de ancho incorrecto y permite elegir si quitar duplicados o vacíos. Protege celdas que podrían interpretarse como fórmulas, por lo que ciertos valores con signo quedan como texto. No envía archivos a ningún servidor.

Ejecuta `python3 -m http.server 8000 --bind 127.0.0.1` y abre `http://127.0.0.1:8000`. Prueba con `node --test`. [Diseño y mapa de evolución](docs/DESIGN.md).
