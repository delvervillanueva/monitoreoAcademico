# Monitoreo Académico

Aplicación de ejemplo para monitoreo académico y control de asistencia universitaria en tiempo real con interfaz para padres.

## Uso

```bash
node server.js
```

Luego abra `http://localhost:3000` en el navegador. Ingrese el ID del estudiante para ver su información y recibir actualizaciones de asistencia en tiempo real.

## Endpoints

- `GET /api/students/:id` – devuelve información académica y asistencia del estudiante.
- `POST /api/attendance` – registra asistencia `{ studentId, course, present }`.
- `GET /events` – canal SSE para actualizaciones en tiempo real.
