# Despliegue con Docker Compose y Kubernetes

## 1. Docker Compose (local / servidor único)

Asegurate de tener tu `.env` configurado en la raíz del proyecto (usando `.env.example` como base).

### Modo producción (imagen standalone)
```bash
docker compose up --build -d
```

Verificar estado y logs:
```bash
docker compose ps
docker compose logs -f web
```

### Modo desarrollo con hot-reload
```bash
docker compose --profile dev up web-dev
```

---

## 2. Kubernetes (`k8s/` + Kustomize)

### Paso 1: Construir y publicar la imagen Docker
Pasá **únicamente** las variables públicas `NEXT_PUBLIC_*` como `--build-arg` (nunca secretos):

```bash
docker build \
  --build-arg NEXT_PUBLIC_SUPABASE_URL="https://TU-PROYECTO.supabase.co" \
  --build-arg NEXT_PUBLIC_SUPABASE_ANON_KEY="TU_ANON_KEY" \
  --build-arg NEXT_PUBLIC_GOOGLE_CLIENT_ID="TU_GOOGLE_CLIENT_ID" \
  --build-arg NEXT_PUBLIC_PAYPAL_CLIENT_ID="TU_PAYPAL_CLIENT_ID" \
  --build-arg NEXT_PUBLIC_APP_URL="https://b2b.tudominio.com" \
  -t ghcr.io/tu-org/b2b-ecommerce:1.0.0 .

docker push ghcr.io/tu-org/b2b-ecommerce:1.0.0
```

Actualizá la imagen en `k8s/deployment.yaml` y el dominio en `k8s/configmap.yaml` e `k8s/ingress.yaml`.

### Paso 2: Crear el Namespace y el Secret (sin subir secretos a Git)
```bash
kubectl apply -f k8s/namespace.yaml

kubectl -n b2b-ecommerce create secret generic b2b-ecommerce-secret \
  --from-env-file=.env \
  --dry-run=client -o yaml | kubectl apply -f -
```

### Paso 3: Desplegar todos los recursos con Kustomize
```bash
kubectl apply -k k8s/
kubectl -n b2b-ecommerce rollout status deployment/b2b-ecommerce
kubectl -n b2b-ecommerce get pods,svc,ingress,hpa,cronjob
```

### Recursos incluidos
- `namespace.yaml`: namespace aislado `b2b-ecommerce`.
- `configmap.yaml`: configuración pública y no sensible.
- `secret.example.yaml`: plantilla de secretos (nunca commitear `k8s/secret.yaml`).
- `deployment.yaml`: 2 réplicas, usuario no-root (`UID 1001`), `startupProbe`/`readinessProbe`/`livenessProbe` contra `/api/health`, límites de CPU/RAM y RollingUpdate sin downtime.
- `service.yaml`: `ClusterIP` en puerto `80 -> 3000`.
- `ingress.yaml`: NGINX Ingress con TLS.
- `hpa.yaml`: autoescalado de 2 a 6 pods (70% CPU / 80% memoria).
- `pdb.yaml`: mantiene al menos 1 pod disponible durante mantenimientos del clúster.
- `cronjob-erp-webhooks.yaml`: ejecuta `POST /api/webhooks/erp` cada 5 minutos autenticado con `CRON_SECRET`.
