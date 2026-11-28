# ============================================================
# membresias/validadores.py — VALIDACIÓN DEL COMPROBANTE SUBIDO
# Solo se aceptan archivos PDF, JPG o PNG de hasta 5 MB.
# ============================================================
from django.core.exceptions import ValidationError
from django.core.validators import FileExtensionValidator

TAMANO_MAXIMO_MB = 5

# Validador de extensión (se compara en minúsculas).
validar_extension_comprobante = FileExtensionValidator(
    allowed_extensions=["pdf", "jpg", "jpeg", "png"],
    message="Solo se aceptan archivos PDF, JPG o PNG.",
)


def validar_tamano_comprobante(archivo) -> None:
    """Rechaza archivos de más de 5 MB."""
    if archivo.size > TAMANO_MAXIMO_MB * 1024 * 1024:
        raise ValidationError(f"El archivo es muy pesado: el máximo es {TAMANO_MAXIMO_MB} MB.")
