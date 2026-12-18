import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const clientDirectory = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const publicDirectory = resolve(clientDirectory, 'public')
const backendCandidates = process.env.NGAT_BACKEND_DIR
  ? [resolve(process.env.NGAT_BACKEND_DIR)]
  : [
      resolve(clientDirectory, '..', 'server'),
      resolve(clientDirectory, '..', 'NGAT-Backend'),
    ]
const backendDirectory = backendCandidates.find((candidate) =>
  existsSync(join(candidate, 'package.json'))
  && existsSync(join(candidate, 'src', 'db', 'exportOfflineContent.ts')),
)

if (!backendDirectory) {
  throw new Error(
    'Could not find the NGAT backend checkout. Clone it beside the frontend or set NGAT_BACKEND_DIR.',
  )
}

const result = spawnSync('npm run db:export-offline-content', {
  cwd: backendDirectory,
  env: {
    ...process.env,
    OFFLINE_CONTENT_OUTPUT_DIR: publicDirectory,
  },
  shell: true,
  stdio: 'inherit',
})

if (result.error) throw result.error
if (result.status !== 0) process.exitCode = result.status ?? 1
