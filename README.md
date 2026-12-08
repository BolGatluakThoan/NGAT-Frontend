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

## Build a signed Android release

Keep the Android keystore and its `.properties` file outside the repository. Set
`NGAT_RELEASE_SIGNING_PROPERTIES` to the properties-file path, then build:

```powershell
$env:NGAT_RELEASE_SIGNING_PROPERTIES = 'C:\path\to\NGATMasterGuide-release-signing.properties'
npm run android:sync
Set-Location android
.\gradlew.bat assembleRelease
```

The signed APK is written to `android\app\build\outputs\apk\release\app-release.apk`.
The Android version code and version name must be increased for each update.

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
