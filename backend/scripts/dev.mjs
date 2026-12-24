import { spawn, spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const projectDirectory = fileURLToPath(new URL('../', import.meta.url))
const compilerPath = fileURLToPath(new URL('../node_modules/typescript/bin/tsc', import.meta.url))

const initialBuild = spawnSync(process.execPath, [compilerPath, '-p', 'tsconfig.json'], {
  cwd: projectDirectory,
  stdio: 'inherit',
})

if (initialBuild.error) throw initialBuild.error
if (initialBuild.status !== 0) process.exit(initialBuild.status ?? 1)

let stopping = false
const compiler = spawn(process.execPath, [compilerPath, '-p', 'tsconfig.json', '--watch', '--preserveWatchOutput'], {
  cwd: projectDirectory,
  stdio: 'inherit',
})
const server = spawn(process.execPath, ['--watch', 'dist/server.js'], {
  cwd: projectDirectory,
  stdio: 'inherit',
})

function stop(exitCode = 0) {
  if (stopping) return
  stopping = true
  compiler.kill()
  server.kill()
  process.exitCode = exitCode
}

compiler.once('error', (error) => {
  console.error('Unable to start the TypeScript watcher:', error)
  stop(1)
})
compiler.once('exit', (code) => {
  if (!stopping) stop(code ?? 1)
})
server.once('error', (error) => {
  console.error('Unable to start the AutoVolt server:', error)
  stop(1)
})
server.once('exit', (code) => {
  if (!stopping) stop(code ?? 1)
})

process.once('SIGINT', () => stop(0))
process.once('SIGTERM', () => stop(0))
