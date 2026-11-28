# ============================================================
# socios/serializers.py — SERIALIZADOR DEL SOCIO (API)
# Al CREAR un socio la API también crea su cuenta de usuario (rol
# SOCIO) en un solo paso, igual que la pantalla web de recepción:
# se envían username, first_name, last_name, email y password.
# Al EDITAR, esos campos se ignoran: solo cambian teléfono y contacto.
# ============================================================
from django.contrib.auth.password_validation import validate_password
from django.db import transaction
from rest_framework import serializers

from usuarios.models import Rol, Usuario

from .models import Socio
from .validadores import formatear_rut, validar_rut

CAMPOS_DE_USUARIO = ["username", "first_name", "last_name", "email", "password"]


class SocioSerializer(serializers.ModelSerializer):
    nombre_completo = serializers.CharField(source="usuario.nombre_completo", read_only=True)
    username = serializers.CharField(max_length=150, required=False)
    first_name = serializers.CharField(max_length=150, write_only=True, required=False)
    last_name = serializers.CharField(max_length=150, write_only=True, required=False)
    email = serializers.EmailField(required=False)
    password = serializers.CharField(write_only=True, required=False, style={"input_type": "password"})
    activo = serializers.BooleanField(source="usuario.is_active", read_only=True)

    class Meta:
        model = Socio
        fields = [
            "id", "usuario", "username", "first_name", "last_name", "email", "password",
            "nombre_completo", "activo", "rut", "telefono",
            "contacto_emergencia_nombre", "contacto_emergencia_telefono", "token_qr", "creado_en",
        ]
        read_only_fields = ["id", "usuario", "token_qr", "creado_en"]

    def to_representation(self, instance):
        """En la respuesta, username y email salen del usuario del socio."""
        datos = super().to_representation(instance)
        datos["username"] = instance.usuario.username
        datos["email"] = instance.usuario.email
        return datos

    def validate_rut(self, valor):
        valor = formatear_rut(valor)
        existentes = Socio.objects.filter(rut=valor)
        if self.instance is not None:
            existentes = existentes.exclude(pk=self.instance.pk)
        if existentes.exists():
            raise serializers.ValidationError("Ya existe un socio con ese RUT.")
        return valor

    def validate_username(self, valor):
        if Usuario.objects.filter(username=valor).exists():
            raise serializers.ValidationError("Ya existe un usuario con ese nombre.")
        return valor

    def validate_email(self, valor):
        if Usuario.objects.filter(email=valor).exists():
            raise serializers.ValidationError("Ya existe un usuario con ese correo electrónico.")
        return valor

    def validate_password(self, valor):
        validate_password(valor)
        return valor

    def validate(self, datos):
        if self.instance is None:
            # Alta: los datos de la cuenta son obligatorios.
            faltan = {c: "Este campo es obligatorio." for c in CAMPOS_DE_USUARIO if not datos.get(c)}
            if faltan:
                raise serializers.ValidationError(faltan)
        return datos

    @transaction.atomic
    def create(self, datos):
        usuario = Usuario.objects.create_user(
            username=datos.pop("username"),
            password=datos.pop("password"),
            email=datos.pop("email"),
            first_name=datos.pop("first_name"),
            last_name=datos.pop("last_name"),
            rol=Rol.SOCIO,
        )
        return Socio.objects.create(usuario=usuario, **datos)

    def update(self, instancia, datos):
        # Al editar no se tocan los datos de la cuenta.
        for campo in CAMPOS_DE_USUARIO:
            datos.pop(campo, None)
        return super().update(instancia, datos)
