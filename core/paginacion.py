# ============================================================
# core/paginacion.py — PAGINACIÓN DE LA API
# Igual que la paginación normal de DRF (10 por página), pero deja
# pedir más con ?page_size=N (máximo 100). El frontend lo usa para
# llenar las listas desplegables con una sola solicitud, porque el
# API Gateway limita las solicitudes por segundo.
# ============================================================
from rest_framework.pagination import PageNumberPagination


class PaginacionFitLife(PageNumberPagination):
    page_size_query_param = "page_size"
    max_page_size = 100
