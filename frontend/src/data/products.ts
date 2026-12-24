export type ProductCategory = 'Car Batteries' | 'Bike Batteries' | 'Truck Batteries'

export type BatteryProduct = {
  id: string
  brand: string
  model: string
  name: string
  category: ProductCategory
  voltage: number
  capacityAh: number
  retailPrice: number
  wholesalePrice: number
  stock: number
  active: boolean
  image: string
  imageAlt: string
}

export const categories: ProductCategory[] = [
  'Car Batteries',
  'Bike Batteries',
  'Truck Batteries',
]

export const products: BatteryProduct[] = [
  { id: 'voltmax-car-55', brand: 'VoltMax', model: 'VM-55D23L', name: 'VoltMax Car Battery', category: 'Car Batteries', voltage: 12, capacityAh: 55, retailPrice: 6899, wholesalePrice: 6209, stock: 12, active: true, image: 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=900&q=85', imageAlt: 'Automotive battery ready for installation' },
  { id: 'powercell-car-65', brand: 'PowerCell', model: 'PC-65B24L', name: 'PowerCell Premium', category: 'Car Batteries', voltage: 12, capacityAh: 65, retailPrice: 8299, wholesalePrice: 7469, stock: 8, active: true, image: 'https://images.unsplash.com/photo-1486262715619-67b85e0b08d3?auto=format&fit=crop&w=900&q=85', imageAlt: 'Car engine bay' },
  { id: 'voltmax-bike-9', brand: 'VoltMax', model: 'VM-9BS', name: 'VoltMax Bike Battery', category: 'Bike Batteries', voltage: 12, capacityAh: 9, retailPrice: 1899, wholesalePrice: 1709, stock: 20, active: true, image: 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=900&q=85', imageAlt: 'Motorcycle ready for the road' },
  { id: 'roadking-bike-7', brand: 'RoadKing', model: 'RK-7L', name: 'RoadKing Compact', category: 'Bike Batteries', voltage: 12, capacityAh: 7, retailPrice: 1499, wholesalePrice: 1349, stock: 16, active: true, image: 'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=900&q=85', imageAlt: 'Motorcycle detail' },
  { id: 'powercell-truck-150', brand: 'PowerCell', model: 'PC-150G51', name: 'PowerCell Heavy Duty', category: 'Truck Batteries', voltage: 12, capacityAh: 150, retailPrice: 18499, wholesalePrice: 16649, stock: 6, active: true, image: 'https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?auto=format&fit=crop&w=900&q=85', imageAlt: 'Heavy duty transport truck' },
  { id: 'roadking-truck-180', brand: 'RoadKing', model: 'RK-180F', name: 'RoadKing Fleet Pro', category: 'Truck Batteries', voltage: 12, capacityAh: 180, retailPrice: 21999, wholesalePrice: 19799, stock: 5, active: true, image: 'https://images.unsplash.com/photo-1519003722824-194d4455a60c?auto=format&fit=crop&w=900&q=85', imageAlt: 'Commercial truck on the road' },
]
