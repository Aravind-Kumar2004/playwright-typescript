import { app } from './app.js'
import { config } from './config/env.js'
import { prisma } from './config/database.js'
import type { Server } from 'node:http'

let server: Server | undefined

async function startServer() {
  try {
    await prisma.$connect()
    server = app.listen(config.port, () => {
    console.log(`AutoVolt API listening on port ${config.port}`)
  })
  } catch (error: unknown) {
    console.error('Unable to connect to the database or start AutoVolt API:', error)
    await prisma.$disconnect()
    process.exitCode = 1
  }
}

async function shutdown(signal: NodeJS.Signals) {
  console.log(`${signal} received; closing AutoVolt API.`)
  if (!server) {
    await prisma.$disconnect()
    return
  }
  server.close(async (error) => {
    if (error) console.error('Error while closing the HTTP server:', error)
    await prisma.$disconnect()
    process.exitCode = error ? 1 : 0
  })
}

process.once('SIGINT', () => void shutdown('SIGINT'))
process.once('SIGTERM', () => void shutdown('SIGTERM'))

void startServer()
