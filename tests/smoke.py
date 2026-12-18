"""Prueba de la vista previa de limpieza y del CSV descargado."""
import csv
import io
import os
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright


@contextmanager
def serve():
    root = Path(__file__).resolve().parents[1]
    handler = partial(SimpleHTTPRequestHandler, directory=str(root))
    server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    thread = Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        yield f"http://127.0.0.1:{server.server_port}"
    finally:
        server.shutdown()
        server.server_close()
        thread.join()


with serve() as url, sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        executable_path=os.environ.get("CHROMIUM_PATH"), args=["--no-sandbox"]
    )
    page = browser.new_page(viewport={"width": int(os.getenv("VIEWPORT_WIDTH", "390")), "height": 844})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(url)
    page.get_by_role("button", name="Cargar ejemplo ficticio").press("Enter")
    removals = page.locator("#removal-list li")
    expect(page.locator("#count")).to_contain_text("4 de 5")
    expect(removals).to_have_count(1)
    expect(removals.first).to_contain_text("Fila de datos 5")
    expect(removals.first).to_contain_text("línea 7")
    expect(removals.first).to_contain_text("Ancho incorrecto")

    page.get_by_label("Quitar duplicados exactos").press("Space")
    page.get_by_label("Quitar filas con celdas vacías").press("Space")
    expect(page.get_by_label("Quitar filas con celdas vacías")).to_be_focused()
    expect(page.locator("#count")).to_contain_text("2 de 5")
    expect(removals).to_have_count(3)
    expect(page.locator("#table tbody tr")).to_have_count(5)
    with page.expect_download() as event:
        page.get_by_role("button", name="Descargar copia CSV").press("Enter")
    download = event.value
    assert download.suggested_filename == "datos-a-punto-copia.csv"
    rows = list(csv.reader(io.StringIO(download.path().read_text()), delimiter=";"))
    assert rows == [
        ["pedido", "producto", "cantidad"],
        ["P-101", "Jabón, limón", "3"],
        ["P-103", "Taza\nAzul", "2"],
    ], rows

    output_separator = page.get_by_label("Separador de la copia")
    status_before = page.locator("#status").inner_text()
    output_separator.select_option("tab")
    expect(page.locator("#count")).to_contain_text("2 de 5")
    expect(page.locator("#status")).to_have_text(status_before)
    with page.expect_download() as event:
        page.get_by_role("button", name="Descargar copia TSV").press("Enter")
    assert event.value.suggested_filename == "datos-a-punto-copia.tsv"
    assert list(csv.reader(io.StringIO(event.value.path().read_text()), delimiter="\t")) == rows
    assert page.evaluate("document.documentElement.scrollWidth === innerWidth")

    raw = ("id,valor\n" + "".join(f"{i},\n" for i in range(1, 26))).encode()
    page.locator("#file").set_input_files(
        {"name": "solo-incompletas.csv", "mimeType": "text/csv", "buffer": raw}
    )
    expect(output_separator).to_have_value("source")
    expect(page.locator("#count")).to_contain_text("0 de 25")
    expect(removals).to_have_count(20)
    expect(page.locator("#removal-summary")).to_contain_text("25")
    expect(page.get_by_role("button", name="Descargar copia CSV")).to_be_disabled()
    page.get_by_label("Quitar filas con celdas vacías").press("Space")
    expect(page.locator("#count")).to_contain_text("25 de 25")
    expect(removals).to_have_count(0)
    expect(page.locator("#removal-empty")).to_be_visible()
    raw = b'@id, nombre \n1,"  =1  "\n2,Valido\n3,=2,extra\n'
    page.locator("#file").set_input_files(
        {"name": "antes-y-despues.csv", "mimeType": "text/csv", "buffer": raw}
    )
    trim = page.get_by_label("Recortar espacios exteriores de los valores")
    trim.press("Space")
    expect(trim).to_be_focused()
    changes = page.locator("#change-list li")
    expect(changes).to_have_count(2)
    expect(changes.nth(1)).to_contain_text("Espacios exteriores y Protección de fórmula")
    expect(changes.nth(1)).to_contain_text("··=1··")
    with page.expect_download() as event:
        page.get_by_role("button", name="Descargar copia CSV").press("Enter")
    cleaned = list(csv.reader(io.StringIO(event.value.path().read_text())))
    assert cleaned == [["'@id", " nombre "], ["1", "'=1"], ["2", "Valido"]]
    audit_button = page.get_by_role("button", name="Descargar cambios de celdas CSV")
    with page.expect_download() as event:
        audit_button.press("Enter")
    assert event.value.suggested_filename == "datos-a-punto-celdas-modificadas.csv"
    audit = list(csv.reader(io.StringIO(event.value.path().read_text())))
    assert audit == [["Fila de datos", "Línea original", "Columna", "Motivos"],
                     ["Encabezado", "1", "1", "Protección de fórmula"],
                     ["1", "2", "2", "Espacios exteriores; Protección de fórmula"]]
    expect(audit_button).to_be_focused()
    trim.press("Space")
    expect(changes.nth(1)).not_to_contain_text("Espacios exteriores")
    wide = ",".join(["id"] * 13).encode() + b"\n" + b",".join([b"A"] * 12 + [b"001"]) + b"\n" + b",".join([b"B"] * 12 + [b"1"]) + b"\nmalformada\n"
    page.locator("#file").set_input_files(
        {"name": "perfil.csv", "mimeType": "text/csv", "buffer": wide}
    )
    expect(page.locator("#column-range")).to_have_text("Elige entre 1 y 13. Filas excluidas por ancho incorrecto: 1.")
    page.get_by_text("Diagnóstico por columna", exact=True).press("Enter")
    number = page.get_by_role("spinbutton",name="Número de columna")
    number.fill("13")
    number.press("Enter")
    expect(page.locator("#column-result")).to_contain_text("Columna 13: id. 2 filas")
    expect(page.locator("#column-profile div").last).to_contain_text("1")
    prior=page.locator("#column-profile").inner_text()
    trim.press("Space")
    assert page.locator("#column-profile").inner_text() == prior
    with page.expect_download() as event:
        page.get_by_role("button", name="Descargar copia CSV").press("Enter")
    assert list(csv.reader(io.StringIO(event.value.path().read_text())))[1][-1] == "001"
    assert page.evaluate("document.documentElement.scrollWidth === innerWidth")
    many = ('id,valor\n' + ''.join(f'{i},Valor {i}\n' for i in range(51)) + '51,\n').encode()
    page.locator("#file").set_input_files(
        {"name": "paginado.csv", "mimeType": "text/csv", "buffer": many}
    )
    table_rows = page.locator("#table tbody tr")
    note = page.locator("#preview-note")
    expect(table_rows).to_have_count(50)
    expect(note).to_contain_text("1–50 de 52")
    page.get_by_role("button", name="Siguiente").press("Enter")
    expect(table_rows).to_have_count(2)
    expect(note).to_be_focused()
    expect(note).to_contain_text("51–52 de 52")
    picker = page.get_by_label("Filtrar la vista previa")
    picker.select_option("missing")
    expect(table_rows).to_have_count(1)
    expect(table_rows.first).to_contain_text("Incompleta")
    expect(table_rows.first.locator("td").first).to_have_text("53")
    expect(note).to_contain_text("1–1 de 1")
    picker.select_option("duplicate")
    expect(table_rows).to_have_count(0)
    expect(note).to_contain_text("No hay filas")
    with page.expect_download() as result:
        page.get_by_role("button", name="Descargar copia CSV").press("Enter")
    out = list(csv.reader(io.StringIO(result.value.path().read_text())))
    assert len(out) >= 52 and out[1] == ["0", "Valor 0"]
    assert page.evaluate("document.documentElement.scrollWidth === innerWidth")
    page.set_viewport_size({"width": 1280, "height": 900})
    page.locator("#file").set_input_files(
        {"name": "perfil.tsv", "mimeType": "text/tab-separated-values", "buffer": b'id\tvalor\n001\t"azul, claro"\n'}
    )
    expect(page.locator("#status")).to_contain_text("tabulación")
    expect(page.get_by_role("button", name="Descargar copia TSV")).to_be_enabled()
    output_separator.select_option(",")
    with page.expect_download() as event:
        page.get_by_role("button", name="Descargar copia CSV").press("Enter")
    assert event.value.suggested_filename == "datos-a-punto-copia.csv"
    assert list(csv.reader(io.StringIO(event.value.path().read_text()))) == [["id", "valor"], ["001", "azul, claro"]]
    assert page.evaluate("document.documentElement.scrollWidth === innerWidth")
    exclusion_button = page.get_by_role("button", name="Descargar exclusiones CSV")
    missing = page.get_by_label("Quitar filas con celdas vacías")
    if missing.is_checked():
        missing.press("Space")
    expect(exclusion_button).to_be_disabled()
    for width in (390, 1280):
        page.set_viewport_size({"width": width, "height": 900})
        check = browser.new_page(viewport={"width": width, "height": 900}, accept_downloads=True)
        check.on("pageerror", lambda err: errors.append(str(err)))
        check.goto(page.url)
        payload = b"id,privado\n" + b"".join(f"{i},\n".encode() for i in range(23))
        check.locator("#file").set_input_files({"name":"confidencial.csv","mimeType":"text/csv","buffer":payload})
        button = check.get_by_role("button", name="Descargar exclusiones CSV")
        expect(button).to_be_disabled()
        check.get_by_label("Quitar filas con celdas vacías").press("Space")
        expect(check.locator("#removal-list li")).to_have_count(20)
        expect(check.get_by_role("button", name="Descargar copia CSV")).to_be_disabled()
        check.get_by_label("Filtrar la vista previa").select_option("duplicate")
        check.get_by_label("Separador de la copia").select_option("tab")
        with check.expect_download() as event:
            button.press("Enter")
        assert event.value.suggested_filename == "datos-a-punto-exclusiones.csv"
        rows = list(csv.reader(io.StringIO(event.value.path().read_text())))
        assert rows[0] == ["Fila de datos", "Línea original", "Motivos"]
        assert rows[1:] == [[str(i),str(i+1),"Incompleta"] for i in range(1,24)]
        expect(button).to_be_focused()
        assert check.evaluate("document.documentElement.scrollWidth === innerWidth")
        check.close()
    for width in (390, 1280):
        page.reload()
        page.set_viewport_size({"width": width, "height": 900})
        payload = b'id;valor\n001;12\n2;1,5\n3;\n4;texto\n5;6;extra\n'
        page.locator("#file").set_input_files({"name": "formato.csv", "mimeType": "text/csv", "buffer": payload})
        page.get_by_text("Diagnóstico por columna", exact=True).press("Enter")
        page.get_by_role("spinbutton", name="Número de columna").fill("2")
        format_kind = page.get_by_label("Formato esperado")
        format_kind.select_option("integer")
        submit = page.get_by_role("button", name="Revisar columna")
        submit.press("Enter")
        expect(submit).to_be_focused()
        expect(page.locator("#format-result")).to_have_text("No cumplen: 2 de 3 valores. Vacíos omitidos: 1.")
        expect(page.locator("#format-list li")).to_have_text(["Fila de datos 2 · línea 3", "Fila de datos 4 · línea 5"])
        format_kind.select_option("number")
        submit.press("Enter")
        expect(page.locator("#format-result")).to_have_text("No cumplen: 1 de 3 valores. Vacíos omitidos: 1.")
        expect(page.locator("#count")).to_contain_text("4 de 5")
        with page.expect_download() as event:
            page.get_by_role("button", name="Descargar copia CSV").press("Enter")
        assert list(csv.reader(io.StringIO(event.value.path().read_text()), delimiter=";"))[1:3] == [["001", "12"], ["2", "1,5"]]
        assert page.evaluate("document.documentElement.scrollWidth === innerWidth")
        page.get_by_role("button", name="Cargar ejemplo ficticio").press("Enter")
        expect(format_kind).to_have_value("")
        expect(page.locator("#format-result")).to_be_hidden()
    for width in (390, 1280):
        page.reload()
        page.set_viewport_size({"width": width, "height": 900})
        payload = b"id;fecha\n1;2000-02-29\n2;1900-02-29\n3;\n4;2025-04-30\n"
        page.locator("#file").set_input_files({"name": "fechas.csv", "mimeType": "text/csv", "buffer": payload})
        download = page.get_by_role("button", name="Descargar copia CSV")
        with page.expect_download() as before:
            download.press("Enter")
        original = before.value.path().read_bytes()
        page.get_by_text("Diagnóstico por columna", exact=True).press("Enter")
        page.get_by_role("spinbutton", name="Número de columna").fill("2")
        variant = page.get_by_label("Formato esperado")
        variant.press("End")
        expect(variant).to_have_value("date")
        page.get_by_role("button", name="Revisar columna").press("Enter")
        expect(page.locator("#format-result")).to_have_text("No cumplen: 1 de 3 valores. Vacíos omitidos: 1.")
        expect(page.locator("#format-list li")).to_have_text(["Fila de datos 2 · línea 3"])
        with page.expect_download() as after:
            download.press("Enter")
        assert after.value.path().read_bytes() == original
        assert page.evaluate("document.documentElement.scrollWidth === innerWidth")
    for width in (390, 1280):
        page.set_viewport_size({"width": width, "height": 900})
        page.get_by_role("button", name="Cargar ejemplo ficticio").press("Enter")
        search = page.get_by_role("searchbox", name="Buscar texto en las filas")
        search.fill("JABÓN")
        search.press("Enter")
        expect(page.locator("#table tbody tr")).to_have_count(2)
        picker = page.get_by_label("Filtrar la vista previa")
        picker.select_option("duplicate")
        expect(page.locator("#table tbody tr")).to_have_count(1)
        search.fill("VELA")
        search.press("Enter")
        expect(page.locator("#preview-note")).to_contain_text("No hay filas que coincidan")
        with page.expect_download() as event:
            page.get_by_role("button", name="Descargar copia CSV").press("Enter")
        assert "Vela" in event.value.path().read_text()
        page.get_by_role("button", name="Limpiar búsqueda").press("Enter")
        expect(search).to_be_focused()
        expect(page.locator("#table tbody tr")).to_have_count(1)
        assert page.evaluate("document.documentElement.scrollWidth === innerWidth")
    for width in (390, 1280):
        page.reload()
        page.set_viewport_size({"width": width, "height": 900})
        payload = ("id;nombres-privados\n" + "\n".join("ID-"+str(i)+";reservado" for i in range(25))).encode()
        page.locator("#file").set_input_files({"name":"privado.csv","mimeType":"text/csv","buffer":payload})
        page.get_by_text("Diagnóstico por columna", exact=True).press("Enter")
        audit = page.get_by_role("button", name="Descargar discrepancias CSV")
        expect(audit).to_be_disabled()
        format_picker = page.get_by_label("Formato esperado")
        column = page.get_by_role("spinbutton",name="Número de columna")
        column.fill("2")
        format_picker.select_option("integer")
        page.get_by_role("button",name="Revisar columna").press("Enter")
        expect(page.locator("#format-list li")).to_have_count(20)
        with page.expect_download() as file:
            audit.press("Enter")
        expect(audit).to_be_focused()
        assert file.value.suggested_filename == "datos-a-punto-discrepancias.csv"
        exported = file.value.path().read_text()
        assert "reservado" not in exported and "privado" not in exported and "ID-" not in exported
        report_rows = list(csv.reader(io.StringIO(exported)))
        assert len(report_rows) == 26 and report_rows[-1] == ["25","26","2","Entero"]
        format_picker.select_option("date")
        expect(audit).to_be_disabled()
        expect(page.locator("#format-result")).to_contain_text("Vuelve a revisar")
        column.fill("1")
        expect(audit).to_be_disabled()
        page.get_by_role("button",name="Revisar columna").press("Enter")
        expect(audit).to_be_enabled()
        page.get_by_role("button",name="Cargar ejemplo ficticio").press("Enter")
        expect(audit).to_be_disabled()
        assert page.evaluate("document.documentElement.scrollWidth === innerWidth")
    assert not errors, errors
    browser.close()
    print("Datos a Punto: vista y descarga coinciden; teclado, líneas y límites verificados")
