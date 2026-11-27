# NGAT Master Guide

The React and Vite frontend for NGAT Master Guide.

## Local development

```sh
npm install
npm run dev
```

Create a local `.env` file when needed. Set `VITE_API_BASE_URL` to the backend API
base URL, including `/api/v1` (for example,
`https://ngat-backend.onrender.com/api/v1`). Do not commit environment files.

## Production build

```sh
npm run build
```

The static site output is written to `dist/`.

For a Render Static Site, use `npm install && npm run build` as the build command
and `dist` as the publish directory. Set `VITE_API_BASE_URL` in the site’s
environment settings and add the deployed frontend origin to the backend’s
`CORS_ORIGINS` setting. Configure a rewrite from `/*` to `/index.html` for
client-side routes.
