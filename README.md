# Monitoreo Académico

Aplicación de ejemplo para monitoreo académico y control de asistencia universitaria en tiempo real con interfaz para padres.

## Inicio

Instalar dependencias y ejecutar el servidor:

```bash
npm install
npm start
```

Abra `http://localhost:3000` en el navegador y utilice las credenciales de prueba `padre1/1234` o `padre2/1234`.
El panel mostrará el progreso académico y la asistencia del estudiante asociado y se actualizará en tiempo real.

## Endpoints

- `POST /api/login` – autentica al padre y devuelve un token JWT.
- `GET /api/students/:id` – información académica y asistencia. Requiere encabezado `Authorization: Bearer <token>`.
- `POST /api/attendance` – registra asistencia `{ studentId, course, present }`. Requiere token.
- `GET /events?token=...` – canal SSE que envía actualizaciones de asistencia en tiempo real.
