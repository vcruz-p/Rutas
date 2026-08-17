import type {
  ConsumoCalculation,
  Vehiculo,
} from '@/types'

export function calculateConsumo(
  kilometros: number,
  vehiculo: Pick<Vehiculo, 'km_x_litro' | 'precio_combustible_cup' | 'precio_combustible_usd'>
): ConsumoCalculation {
  const kmPorLitro = vehiculo.km_x_litro || 0
  if (kmPorLitro <= 0) {
    return { litrosConsumidos: 0, costoCup: 0, costoUsd: 0 }
  }
  const litrosConsumidos = kilometros / kmPorLitro
  const costoCup = litrosConsumidos * (vehiculo.precio_combustible_cup || 0)
  const costoUsd = litrosConsumidos * (vehiculo.precio_combustible_usd || 0)
  return {
    litrosConsumidos: Math.round(litrosConsumidos * 100) / 100,
    costoCup: Math.round(costoCup * 100) / 100,
    costoUsd: Math.round(costoUsd * 100) / 100,
  }
}

export function formatCurrency(value: number, currency: 'CUP' | 'USD' = 'CUP'): string {
  const formatter = new Intl.NumberFormat('es-CU', {
    style: 'currency',
    currency: currency === 'CUP' ? 'CUP' : 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  return formatter.format(value)
}

export function formatNumber(value: number, decimals = 2): string {
  return new Intl.NumberFormat('es-CU', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)
}

export function formatDate(date: string | null): string {
  if (!date) return '—'
  return new Date(date).toLocaleDateString('es-CU', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function timeAgo(date: string): string {
  const diff = Date.now() - new Date(date).getTime()
  const minutes = Math.floor(diff / 60000)
  if (minutes < 1) return 'hace segundos'
  if (minutes < 60) return `hace ${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `hace ${hours} h`
  const days = Math.floor(hours / 24)
  return `hace ${days} d`
}
