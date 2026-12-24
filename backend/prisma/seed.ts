import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

const categories = [
  { name: 'Car Batteries' },
  { name: 'Bike Batteries' },
  { name: 'Truck Batteries' },
]

const seedProducts = [
  { name: 'VoltMax Car Battery', brand: 'VoltMax', modelNumber: 'VM-55D23L', description: '12V car battery with dependable everyday starting power.', voltage: 12, capacityAh: '55', retailPrice: '6899.00', wholesalePrice: '6209.00', categoryName: 'Car Batteries', quantity: 12 },
  { name: 'PowerCell Premium', brand: 'PowerCell', modelNumber: 'PC-65B24L', description: 'Premium 12V battery for passenger vehicles.', voltage: 12, capacityAh: '65', retailPrice: '8299.00', wholesalePrice: '7469.00', categoryName: 'Car Batteries', quantity: 8 },
  { name: 'VoltMax Bike Battery', brand: 'VoltMax', modelNumber: 'VM-9BS', description: 'Compact 12V battery for motorcycles.', voltage: 12, capacityAh: '9', retailPrice: '1899.00', wholesalePrice: '1709.00', categoryName: 'Bike Batteries', quantity: 20 },
  { name: 'RoadKing Compact', brand: 'RoadKing', modelNumber: 'RK-7L', description: 'Compact 12V battery for two-wheelers.', voltage: 12, capacityAh: '7', retailPrice: '1499.00', wholesalePrice: '1349.00', categoryName: 'Bike Batteries', quantity: 16 },
  { name: 'PowerCell Heavy Duty', brand: 'PowerCell', modelNumber: 'PC-150G51', description: 'Heavy-duty 12V battery for commercial vehicles.', voltage: 12, capacityAh: '150', retailPrice: '18499.00', wholesalePrice: '16649.00', categoryName: 'Truck Batteries', quantity: 6 },
  { name: 'RoadKing Fleet Pro', brand: 'RoadKing', modelNumber: 'RK-180F', description: 'High-capacity 12V battery for fleet trucks.', voltage: 12, capacityAh: '180', retailPrice: '21999.00', wholesalePrice: '19799.00', categoryName: 'Truck Batteries', quantity: 5 },
]

async function main() {
  for (const category of categories) {
    await prisma.category.upsert({
      where: { name: category.name },
      update: {},
      create: category,
    })
  }

  for (const seedProduct of seedProducts) {
    const { categoryName, quantity, ...productFields } = seedProduct
    const category = await prisma.category.findUniqueOrThrow({ where: { name: categoryName } })
    const product = await prisma.product.upsert({
      where: { modelNumber: productFields.modelNumber },
      update: { ...productFields, categoryId: category.id },
      create: { ...productFields, categoryId: category.id },
    })
    await prisma.inventory.upsert({
      where: { productId: product.id },
      update: { quantity },
      create: { productId: product.id, quantity },
    })
  }

  console.log(`Seeded ${categories.length} categories and ${seedProducts.length} products.`)
}

main()
  .catch((error: unknown) => {
    console.error('Database seed failed:', error)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
