# ============================================================
# core/test_frontend.py — PRUEBAS DE ESTRUCTURA DEL FRONTEND
# No abren un navegador: leen los archivos de frontend/ y revisan
# lo que la política de seguridad (CSP) y la matriz de roles exigen.
# ============================================================
import re
from pathlib import Path

from django.test import SimpleTestCase

CARPETA = Path(__file__).resolve().parent.parent / "frontend"


def _leer(ruta: str) -> str:
    return (CARPETA / ruta).read_text(encoding="utf-8")


class EstructuraDelFrontendTests(SimpleTestCase):
    def test_ninguna_pagina_tiene_estilos_ni_scripts_en_linea(self):
        """La CSP (script-src 'self'; style-src 'self') bloquearía cualquier código escrito dentro del HTML."""
        for pagina in sorted(CARPETA.glob("*.html")):
            with self.subTest(pagina=pagina.name):
                texto = pagina.read_text(encoding="utf-8")
                self.assertNotRegex(texto, r"\sstyle\s*=", "atributo style= en línea")
                self.assertNotIn("<style", texto, "bloque <style> en línea")
                # Todo <script> debe traer src="...": ninguno con código adentro.
                for etiqueta in re.findall(r"<script\b[^>]*>", texto):
                    self.assertIn("src=", etiqueta, "script en línea")
                self.assertNotRegex(texto, r"\son[a-z]+\s*=", "manejador de eventos en línea (onclick=...)")

    def test_la_pagina_de_clases_existe_y_carga_su_script(self):
        texto = _leer("clases.html")
        self.assertIn('src="js/clases.js"', texto)
        self.assertTrue((CARPETA / "js" / "clases.js").exists())

    def test_existe_el_mapa_de_pantallas_por_rol(self):
        comun = _leer("js/comun.js")
        self.assertIn("const PANTALLAS_POR_ROL", comun)
        for rol in ("ADMINISTRADOR", "RECEPCION", "INSTRUCTOR", "SOCIO"):
            self.assertRegex(comun, rf"{rol}:\s*\[")

    def test_matriz_de_roles_del_frontend(self):
        comun = _leer("js/comun.js")
        bloque = comun[comun.index("const PANTALLAS_POR_ROL"):comun.index("};", comun.index("const PANTALLAS_POR_ROL"))]
        filas = dict(re.findall(r"(\w+):\s*\[([^\]]*)\]", bloque))
        for rol in ("ADMINISTRADOR", "RECEPCION"):
            self.assertIn("socios.html", filas[rol])
            self.assertIn("pagos.html", filas[rol])
            self.assertIn("clases.html", filas[rol])
        for rol in ("INSTRUCTOR", "SOCIO"):
            self.assertIn("clases.html", filas[rol])
            self.assertNotIn("socios.html", filas[rol])
            self.assertNotIn("pagos.html", filas[rol])

    def test_cada_pagina_protegida_pasa_por_armar_pagina(self):
        """armarPagina() es quien redirige a inicio.html si el rol no puede ver la página."""
        for pagina, script in (("inicio", "inicio.js"), ("socios", "socios.js"), ("pagos", "pagos.js"), ("clases", "clases.js")):
            with self.subTest(pagina=pagina):
                self.assertIn(f'armarPagina("{pagina}.html")', _leer(f"js/{script}"))
        self.assertIn('window.location.href = "inicio.html"', _leer("js/comun.js"))

    def test_los_botones_de_gestion_de_clases_son_solo_del_administrador(self):
        clases = _leer("js/clases.js")
        self.assertIn('const esAdmin = rol === "ADMINISTRADOR"', clases)
        self.assertIn("if (esAdmin) {", clases)
        # El botón "Crear clase" nace oculto en el HTML.
        self.assertRegex(_leer("clases.html"), r'id="barra-admin"[^>]*\bhidden\b')
