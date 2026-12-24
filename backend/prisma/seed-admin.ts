import 'dotenv/config'
import bcrypt from 'bcrypt'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main(): Promise<void> {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  const password = process.env.ADMIN_PASSWORD
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Set a valid ADMIN_EMAIL in backend/.env before seeding the development admin.')
  }
  if (!password || password.length < 12 || Buffer.byteLength(password, 'utf8') > 72) {
    throw new Error('ADMIN_PASSWORD must be at least 12 characters and no more than 72 bytes.')
  }
  const passwordHash = await bcrypt.hash(password, 12)
  await prisma.user.upsert({
    where: { email },
    update: {
      name: 'AutoVolt Admin',
      password: passwordHash,
      role: 'ADMIN',
      status: 'ACTIVE',
      phone: null,
      businessName: null,
      businessAddress: null,
      gstin: null,
    },
    create: { name: 'AutoVolt Admin', email, password: passwordHash, role: 'ADMIN', status: 'ACTIVE' },
  })
  console.log(`Development admin account initialized for ${email}.`)
}

main()
  .catch((error: unknown) => {
    console.error('Development admin seed failed:', error)
    process.exitCode = 1
  })
  .finally(async () => prisma.$disconnect())
