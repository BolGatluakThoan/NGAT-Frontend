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

## Deploy on Vercel

Import this repository in Vercel and use the Vite defaults:

- Root directory: `./`
- Build command: `npm run build`
- Output directory: `dist`

`vercel.json` proxies `/api/v1/*` to the Render API and rewrites app routes to
`index.html`. The client can keep its default relative API URL, so no
`VITE_API_BASE_URL` variable is needed.

After the first deployment, add the Vercel production origin (for example,
`https://your-project.vercel.app`) to the backend's `CORS_ORIGINS`, preserving
any existing origins, then redeploy the backend.
