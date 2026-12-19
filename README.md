# Mis préstamos

App web para llevar el control de préstamos: clientes, préstamos con interés simple mensual (y otros modos), plan de cuotas, pagos, saldos y atrasos.

- Funciona sin servidor: los datos se guardan en el navegador del dispositivo (usa **Ajustes → Copia de seguridad** de vez en cuando).
- Se instala en el celular como app (PWA): en iPhone, Safari → Compartir → "Agregar a pantalla de inicio"; en Android, Chrome → menú → "Instalar app".
- Se publica gratis con GitHub Pages desde la rama `main`.

## Cuentas de usuario (opcional)

Con Supabase cada persona se registra con correo y contraseña y ve solo sus datos:

1. Crear un proyecto gratis en supabase.com y ejecutar `supabase.sql` en el SQL Editor.
2. En Authentication → URL Configuration, poner la dirección de la app como Site URL.
3. Poner la Project URL y la clave anon/publishable en `config.js`.

Si `config.js` está vacío, la app guarda todo solo en el navegador.

## Publicar una versión nueva

Para que los celulares se actualicen solos, sube el mismo número en tres lugares:
`APP_VERSION` en `index.html`, `version.json` y `CACHE` en `sw.js`.
La app revisa `version.json` al abrirse, al volver a primer plano y cada 30 minutos, y se recarga sola si hay una versión nueva.
