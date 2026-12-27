# Nuestro Lugar

App web privada (instalable como PWA) de Mariana y Felipe. Next.js App Router + Supabase.

## Desarrollo

```bash
npm install
cp .env.example .env.local   # completa la URL y la publishable key
npm run dev
```

Antes de subir a `main` (Vercel despliega desde ahí): `npm run build`.

## Cómo está organizado

- `middleware.ts`: renueva la sesión y exige haber entrado.
- `lib/member.ts`: identifica a la persona con la tabla `members`; `requireModule` protege cada página.
- `lib/modules.ts`: módulos, y de quién es cada módulo privado.
- `lib/preferences.ts`: tema, motivo, animaciones y orden del menú. Se guardan por cuenta en los
  metadatos de usuario de Supabase Auth.
- `app/(app)/`: páginas con sesión.

## Seguridad

La protección de los datos es RLS en Supabase. Ocultar módulos en el menú o responder 404 es
una segunda capa, no un reemplazo. La service role key no se usa en ninguna parte de esta app.

## Estado

Listo: inicio de sesión, menú, configuración por persona y rutas. Los módulos todavía no guardan datos.
