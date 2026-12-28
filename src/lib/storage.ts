import type { TriageMap, TriageRecord, TriageStatus } from '../types'

const STORAGE_KEY = 'forensicledger.triage.v1'

type StoreShape = Record<string, TriageMap>

function readStore(): StoreShape {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as StoreShape
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function writeStore(store: StoreShape): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
}

export function loadTriage(datasetKey: string): TriageMap {
  return readStore()[datasetKey] ?? {}
}

export function saveTriageRecord(
  datasetKey: string,
  transactionId: string,
  patch: Partial<Pick<TriageRecord, 'status' | 'notes'>>,
): TriageMap {
  const store = readStore()
  const current = store[datasetKey] ?? {}
  const previous = current[transactionId] ?? {
    status: 'Open' as TriageStatus,
    notes: '',
    updatedAt: new Date().toISOString(),
  }
  current[transactionId] = {
    status: patch.status ?? previous.status,
    notes: patch.notes ?? previous.notes,
    updatedAt: new Date().toISOString(),
  }
  store[datasetKey] = current
  writeStore(store)
  return current
}

export function defaultTriage(): TriageRecord {
  return { status: 'Open', notes: '', updatedAt: '' }
}
