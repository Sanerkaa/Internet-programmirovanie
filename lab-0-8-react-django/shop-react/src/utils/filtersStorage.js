const FILTERS_KEY = 'technomarket-filters'

export function loadFilters(initialFilters) {
  try {
    const saved = sessionStorage.getItem(FILTERS_KEY)
    return saved ? { ...initialFilters, ...JSON.parse(saved) } : initialFilters
  } catch {
    return initialFilters
  }
}

export function saveFilters(filters) {
  sessionStorage.setItem(FILTERS_KEY, JSON.stringify(filters))
}
