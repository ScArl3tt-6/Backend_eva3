# ============================================================
# usuarios/management/commands/mostrar_hash.py — DEMOSTRAR EL HASH
# Uso: python manage.py mostrar_hash <usuario>
# Muestra, en palabras simples, cómo guarda Django la contraseña
# de un usuario: algoritmo, iteraciones, salt y hash (truncado).
# Nunca muestra la contraseña real: ni siquiera existe en la base.
# ============================================================
from django.core.management.base import BaseCommand, CommandError

from usuarios.models import Usuario


class Command(BaseCommand):
    help = "Muestra cómo está guardada la contraseña de un usuario (algoritmo, iteraciones, salt y hash)."

    def add_arguments(self, parser):
        parser.add_argument("usuario", help="Nombre de usuario (username), por ejemplo: admin")

    def handle(self, *args, **opciones):
        nombre = opciones["usuario"]
        try:
            usuario = Usuario.objects.get(username=nombre)
        except Usuario.DoesNotExist:
            raise CommandError(f"No existe el usuario «{nombre}».")

        # El valor guardado tiene la forma: algoritmo$iteraciones$salt$hash
        partes = usuario.password.split("$")
        if len(partes) != 4:
            raise CommandError("La contraseña de este usuario no tiene un formato de hash conocido.")
        algoritmo, iteraciones, salt, hash_final = partes

        self.stdout.write(f"\nContraseña del usuario «{usuario.username}»")
        self.stdout.write("-" * 50)
        self.stdout.write(f"Algoritmo   : {algoritmo}  (PBKDF2 con SHA-256)")
        self.stdout.write(f"Iteraciones : {iteraciones}  (veces que se repite el cálculo)")
        self.stdout.write(f"Salt        : {salt}  (texto aleatorio propio de este usuario)")
        self.stdout.write(f"Hash        : {hash_final[:20]}...  (truncado)")
        self.stdout.write("-" * 50)
        self.stdout.write(self.style.SUCCESS("La contraseña NO está guardada en texto plano."))
        self.stdout.write("Solo se guarda este resultado, que no se puede deshacer.\n")
