# ============================================================
# socios/views.py — API DEL SOCIO
# Administración/recepción ven y editan todos los socios; un socio
# solo puede ver su propio perfil (nunca el de otro).
# ============================================================
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from usuarios.permisos import EsAdministradorORecepcion

from .models import Socio
from .permisos import EsPropietarioDelSocio
from .serializers import SocioSerializer


class SocioViewSet(viewsets.ModelViewSet):
    """CRUD de socios con control de acceso a nivel de objeto."""

    queryset = Socio.objects.select_related("usuario").all()
    serializer_class = SocioSerializer
    permission_classes = [IsAuthenticated, EsPropietarioDelSocio]
    # Buscador simple de la lista: por RUT, usuario o nombre.
    search_fields = ["rut", "usuario__username", "usuario__first_name", "usuario__last_name"]

    def get_queryset(self):
        usuario = self.request.user
        qs = super().get_queryset()
        if usuario.es_administrador or usuario.es_recepcion:
            return qs
        return qs.filter(usuario=usuario)

    def get_permissions(self):
        if self.action in ("create", "update", "partial_update", "destroy", "dar_de_baja"):
            return [IsAuthenticated(), EsAdministradorORecepcion()]
        return super().get_permissions()

    @action(detail=True, methods=["post"], url_path="dar-de-baja")
    def dar_de_baja(self, request, pk=None):
        """Desactiva la cuenta del socio. La persona NO se borra: se conserva su historial."""
        socio = self.get_object()
        socio.usuario.is_active = False
        socio.usuario.save(update_fields=["is_active"])
        return Response(self.get_serializer(socio).data)
