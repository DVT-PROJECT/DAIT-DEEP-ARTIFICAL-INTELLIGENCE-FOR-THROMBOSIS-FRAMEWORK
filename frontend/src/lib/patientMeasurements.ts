export function formatPatientHeight(heightCm: number | null | undefined, unit?: 'ft' | 'in'): string {
  if (heightCm == null || !Number.isFinite(heightCm)) return '—'
  if (unit === 'ft') return `${Number((heightCm / 30.48).toFixed(2))} ft`
  if (unit === 'in') return `${Number((heightCm / 2.54).toFixed(1))} in`

  const totalInches = Math.round(heightCm / 2.54)
  const feet = Math.floor(totalInches / 12)
  const inches = totalInches - feet * 12
  return `${feet} ft ${inches} in`
}

export function formatPatientWeight(weightKg: number | null | undefined, unit?: 'kg' | 'lb'): string {
  if (weightKg == null || !Number.isFinite(weightKg)) return '—'
  if (unit === 'lb') return `${Number((weightKg * 2.2046226218).toFixed(1))} lb`
  return `${Number(weightKg.toFixed(1))} kg`
}
