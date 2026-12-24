import { prisma } from '../config/database.js'

export function listAvailableCategories() {
  return prisma.category.findMany({
    where: { products: { some: { isActive: true } } },
    select: { id: true, name: true, createdAt: true },
    orderBy: { name: 'asc' },
  })
}
