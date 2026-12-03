# Roadmap IA (PWA)

App instalable del roadmap, publicada con GitHub Pages en `https://babysweethomegt-rgb.github.io/roadmap-ia/`.

- **Progreso**: se guarda en el dispositivo y, si inicias sesión (código por correo), se sincroniza con Supabase.
- **Notificaciones**: un workflow de GitHub Actions (`.github/workflows/push.yml`) envía un aviso a las 7:00 y otro a las 17:00 (hora de Guatemala) usando `push/send.mjs`.
- **Secrets del repositorio** (Settings → Secrets → Actions): `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` y, opcional, `VAPID_SUBJECT`. Nunca van en el código.
- **iPhone**: iOS 16.4 o más. Safari → Compartir → Agregar a pantalla de inicio, abrir desde el ícono, iniciar sesión y pulsar "Activar notificaciones".

Los archivos `index.html`, `sw.js`, `manifest.webmanifest`, íconos y `push/data.json` / `push/schedule.cjs` se generan desde el proyecto del roadmap; no se editan a mano.
