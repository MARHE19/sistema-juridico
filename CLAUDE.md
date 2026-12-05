@AGENTS.md

## Diseño responsive (obligatorio)
- Toda página o componente nuevo o modificado debe funcionar en celular (360–767px), tablet (768–1023px) y desktop (≥1024px).
- Diseña mobile-first: estilos base para celular y luego `md:` y `lg:`.
- Nada de anchos fijos en px en contenedores; usa `w-full` + `max-w-*`. Usa `min-h-dvh` en vez de `h-screen`.
- El sidebar se convierte en menú hamburguesa (drawer) por debajo de `lg`.
- Las tablas anchas van dentro de `overflow-x-auto`, o se muestran como tarjetas en celular.
- Las grillas de KPIs y gráficos bajan a 1 columna en celular y 2 en tablet.
- Áreas táctiles de al menos 44px; fuente de inputs de al menos 16px.
- Antes de dar una tarea por terminada, revisa a 375px, 768px y 1280px que no haya scroll horizontal.
