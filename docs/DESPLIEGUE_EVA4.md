# Despliegue EVA 4 — pasos cortos

Arquitectura: `navegador → EC2 frontend (Nginx) → API Gateway → EC2 backend (Nginx + Gunicorn + Django) → RDS PostgreSQL` y `EC2 backend → S3` (comprobantes). CloudWatch recibe los registros y métricas.

Direcciones usadas:

- Backend: `https://hardpoint-genesis.duckdns.org`
- API Gateway: `https://k2ptwpi738.execute-api.us-east-1.amazonaws.com`
- RDS: `fitlife-db.cyhvbyygpbzl.us-east-1.rds.amazonaws.com` (puerto 5432, base `fitlife_db`)
- Bucket S3: `fitlife-eva4-genesis-2026` (región `us-east-1`)

## A. Actualizar la EC2 del backend

Entre por SSH y ejecute:

```bash
cd /opt/fitlife
git pull
git checkout eva4            # la rama con los cambios de la EVA 4
source .venv/bin/activate
pip install -r requirements.txt
```

**1. Editar el `.env` del servidor** (`nano /opt/fitlife/.env`). Cambie o agregue estas líneas (la contraseña de RDS la escribe usted, nunca se sube a Git):

```
DB_HOST=fitlife-db.cyhvbyygpbzl.us-east-1.rds.amazonaws.com
DB_PORT=5432
DB_NAME=fitlife_db
DB_USER=<usuario de RDS>
DB_PASSWORD=<contraseña de RDS>
DB_SSLMODE=require
USAR_S3=True
AWS_STORAGE_BUCKET_NAME=fitlife-eva4-genesis-2026
AWS_S3_REGION_NAME=us-east-1
```

Deje `CORS_ALLOWED_ORIGINS` sin definir (en producción el API Gateway se encarga de CORS).

**2. Subir el tamaño permitido en Nginx** (si no, los comprobantes de más de 1 MB fallan). En `/etc/nginx/sites-available/fitlife`, dentro del bloque `server { ... }` agregue:

```
client_max_body_size 6m;
```

```bash
sudo nginx -t && sudo systemctl reload nginx
```

**3. Base de datos y servicio**

```bash
python manage.py migrate        # crea las tablas en RDS (incluye el campo del comprobante)
python manage.py seed_data      # usuarios, planes y socios de demostración
python manage.py collectstatic --noinput
sudo systemctl restart fitlife  # reinicia Gunicorn
sudo systemctl status fitlife   # debe decir "active (running)"
```

**4. Comprobar**

```bash
python manage.py mostrar_hash admin     # muestra que la clave está con hash PBKDF2
curl -s -o /dev/null -w "%{http_code}\n" https://k2ptwpi738.execute-api.us-east-1.amazonaws.com/api/auth/token/
```

El `curl` debe responder `405` (la ruta existe, pero pide POST). Si responde `403` o `5xx`, revise el API Gateway.

**Lo que debe estar listo en AWS (a mano):**

- El rol `LabInstanceProfile` está asignado a la EC2 del backend y permite leer y escribir en el bucket.
- El grupo de seguridad de RDS acepta el puerto 5432 **solo** desde el grupo de seguridad de la EC2 del backend.
- El API Gateway tiene CORS activado: origen = dirección de la EC2 del frontend (por ejemplo `http://<IP-del-frontend>`), métodos `GET, POST, PATCH, OPTIONS` y cabeceras `Authorization, Content-Type`.

## B. Montar el frontend en la EC2 nueva

La EC2 nueva debe ser Ubuntu con el puerto 80 abierto en su grupo de seguridad.

```bash
sudo apt update && sudo apt install -y nginx git
git clone https://github.com/ScArl3tt-6/Backend_eva3.git fitlife
cd fitlife
git checkout eva4

# Copiar solo la carpeta frontend/ al lugar que sirve Nginx
sudo mkdir -p /var/www/fitlife-frontend
sudo cp -r frontend/* /var/www/fitlife-frontend/

# Configurar Nginx
sudo cp deploy/nginx-frontend.conf /etc/nginx/sites-available/fitlife-frontend
sudo ln -s /etc/nginx/sites-available/fitlife-frontend /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
```

Abra `http://<IP pública de la EC2 del frontend>/`: debe aparecer «Iniciar sesión».

Si algún día cambia la dirección del API Gateway, edite **solo** `frontend/config.js` (línea `API_BASE`) y vuelva a copiar la carpeta.

Para actualizar el frontend después de un cambio: `git pull && sudo cp -r frontend/* /var/www/fitlife-frontend/`.

## C. Si algo falla

| Síntoma | Causa probable |
|---|---|
| «No se pudo conectar con el servidor» | CORS del API Gateway sin el origen del frontend, o dirección mal escrita en `config.js`. |
| «Estás haciendo demasiadas solicitudes» | Se superó el límite de 2 solicitudes por segundo del API Gateway. Esperar unos segundos. |
| Error al subir un comprobante | Falta `client_max_body_size 6m;` en Nginx, o el rol de la EC2 no tiene permiso sobre el bucket. |
| `migrate` no conecta | Grupo de seguridad de RDS, o `DB_HOST`/`DB_PASSWORD` mal escritos. |
