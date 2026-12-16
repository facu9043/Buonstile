# Pendientes de Buonstile

Hallazgos de la lectura del código del 2026-12-16 (commit `e0292fc`), sin ejecutar el
sitio. El Director decidió postergarlos para atender antes algo más urgente.

## Problemas a corregir

- [ ] **1. Esquema de base desactualizado (prioridad alta).** `src/data/productsApi.js` filtra por
  `site_id`, pero `supabase/schema.sql` no tiene esa columna y sus políticas dejan que cualquier
  usuario logueado edite todos los productos y fotos. **No ejecutar `schema.sql` en la base
  compartida con Ocani.** El commit `8b865e5` dice que las políticas correctas (`site_admins` y
  carpeta por sitio en storage) ya están aplicadas en Supabase: falta verificarlo y versionarlas acá.
- [ ] **2. El carrito se pierde.** `CartContext.jsx` lo guarda solo en memoria, así que se vacía al
  recargar. Los links de `Footer.jsx` usan `<a href>` en vez de `<Link>` y también recargan el sitio.
- [ ] **3. Se puede pedir más que el stock.** `addToCart` y `updateQty` (`CartContext.jsx`) no limitan
  la cantidad.
- [ ] **4. Errores ocultos.** En `ProductRow.jsx`, guardar, activar y subir o quitar fotos no avisan si
  fallan. En `Catalogo.jsx` y `Home.jsx`, un error de carga se ve como si no hubiera productos.
- [ ] **5. Detalles.** La lupa de `Header.jsx` no hace nada, no hay página 404 y faltan tildes en
  varios textos.

## Mejoras de estructura

- [ ] Unificar las categorías, hoy repetidas en `products.js`, `Catalogo.jsx` y `Home.jsx`.
- [ ] Separar `src/data`: datos de marca, reglas de stock y talles, y consultas a Supabase.
- [ ] Centralizar links de WhatsApp, formato de precios, mapa y colores repetidos.
- [ ] Dividir `CheckoutModal.jsx` y `ProductRow.jsx` (más de 200 líneas cada uno).
- [ ] Agregar lint y tests.
