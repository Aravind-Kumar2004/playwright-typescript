import dotenv from 'dotenv'

dotenv.config()

function getPort(value: string | undefined): number {
  if (!value) return 3000
  const port = Number(value)
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535.')
  }
  return port
}

export const config = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: getPort(process.env.PORT),
  frontendOrigin: process.env.FRONTEND_ORIGIN ?? 'http://localhost:5173',
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '1h',
}

if (!config.databaseUrl) {
  throw new Error('DATABASE_URL is required. Copy backend/.env.example to backend/.env and configure the database connection.')
}

if (!config.jwtSecret || config.jwtSecret.length < 32) {
  throw new Error('JWT_SECRET must be set to a secret of at least 32 characters.')
}
