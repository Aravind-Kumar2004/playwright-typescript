import axios from 'axios'
import { useEffect, useState } from 'react'
import { fetchProductCategories, fetchProductPage, type CatalogueProduct, type ProductCategoryRecord } from '../lib/products'

const supportedCategories = ['Car Batteries', 'Bike Batteries', 'Truck Batteries']

export function useProductCatalogue(search: string, categoryId?: string) {
  const [categories, setCategories] = useState<ProductCategoryRecord[]>([])
  const [products, setProducts] = useState<CatalogueProduct[]>([])
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    fetchProductCategories(controller.signal).then((records) => {
      setCategories(records.filter((category) => supportedCategories.includes(category.name)))
    }).catch((requestError: unknown) => {
      if (!controller.signal.aborted && !axios.isCancel(requestError)) {
        setError('Product categories could not be loaded. Please try again.')
      }
    })
    return () => controller.abort()
  }, [retry])

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')
    fetchProductPage({ search: search.trim(), categoryId, page, signal: controller.signal }).then((result) => {
      setProducts(result.products)
      setTotal(result.total)
      setTotalPages(result.totalPages)
    }).catch((requestError: unknown) => {
      if (!controller.signal.aborted && !axios.isCancel(requestError)) {
        const message = axios.isAxiosError<{ message?: string }>(requestError) ? requestError.response?.data?.message : undefined
        setError(message ?? 'Products could not be loaded. Check your connection and try again.')
        setProducts([])
        setTotal(0)
        setTotalPages(1)
      }
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false)
    })
    return () => controller.abort()
  }, [search, categoryId, page, retry])

  function retryLoading() {
    setRetry((current) => current + 1)
  }

  return { categories, products, page, setPage, total, totalPages, loading, error, retryLoading }
}
