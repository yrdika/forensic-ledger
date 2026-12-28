export type ColumnRole =
  | 'date'
  | 'amount'
  | 'vendor'
  | 'account'
  | 'invoiceId'
  | 'description'
  | 'approver'

export type ColumnMapping = Record<ColumnRole, string | null>

export interface ParsedTable {
  headers: string[]
  rows: string[][]
  delimiter: ',' | '\t' | ';'
}

export interface Transaction {
  id: string
  rowIndex: number
  date: Date | null
  dateRaw: string
  hasTime: boolean
  amount: number
  vendor: string
  account: string
  invoiceId: string
  description: string
  approver: string
}

export type RuleId =
  | 'threshold_split'
  | 'duplicate'
  | 'round_number'
  | 'weekend_after_hours'
  | 'statistical_outlier'

export type Severity = 'low' | 'medium' | 'high' | 'critical'

export type TriageStatus = 'Open' | 'Investigating' | 'Confirmed Exception' | 'Cleared'

export interface Flag {
  id: string
  transactionId: string
  ruleId: RuleId
  severity: Severity
  title: string
  detail: string
  relatedTransactionIds: string[]
  exposure: number
}

export interface RuleConfig {
  approvalLimit: number
  splitWindowDays: number
  splitMinRatio: number
  splitMaxRatio: number
  duplicateWindowDays: number
  roundMultiple: number
  roundMinAmount: number
  businessHourStart: number
  businessHourEnd: number
  outlierModifiedZ: number
  outlierIqrK: number
  minGroupSize: number
}

export type ConformityLabel =
  | 'Close Conformity'
  | 'Acceptable Conformity'
  | 'Marginally Acceptable'
  | 'Nonconforming'

export interface DigitBin {
  digit: number
  observedCount: number
  observedFrequency: number
  expectedFrequency: number
  expectedCount: number
  deviation: number
}

export interface BenfordResult {
  order: 'first' | 'second'
  n: number
  bins: DigitBin[]
  chiSquare: number
  degreesOfFreedom: number
  pValue: number
  mad: number
  conformity: ConformityLabel
  criticalValue05: number
}

export interface VendorRisk {
  vendor: string
  transactionCount: number
  totalSpend: number
  flaggedCount: number
  flaggedExposure: number
  concentration: number
  triggeredRules: RuleId[]
  riskScore: number
  riskBand: 'Low' | 'Moderate' | 'Elevated' | 'High'
}

export interface AnalysisSummary {
  transactionCount: number
  totalSpend: number
  flaggedTransactionCount: number
  flagCount: number
  flaggedExposure: number
  highRiskVendorCount: number
  ruleCounts: Record<RuleId, number>
}

export interface AnalysisResult {
  benfordFirst: BenfordResult
  benfordSecond: BenfordResult
  flags: Flag[]
  vendors: VendorRisk[]
  summary: AnalysisSummary
}

export interface TriageRecord {
  status: TriageStatus
  notes: string
  updatedAt: string
}

export type TriageMap = Record<string, TriageRecord>

export interface LoadedLedger {
  key: string
  name: string
  source: 'sample' | 'upload'
  table: ParsedTable
  mapping: ColumnMapping
}

export const COLUMN_ROLES: ColumnRole[] = [
  'date',
  'amount',
  'vendor',
  'account',
  'invoiceId',
  'description',
  'approver',
]

export const RULE_LABELS: Record<RuleId, string> = {
  threshold_split: 'Threshold Splitting',
  duplicate: 'Duplicate / Near-Duplicate',
  round_number: 'Round-Number Bias',
  weekend_after_hours: 'Weekend / After-Hours',
  statistical_outlier: 'Statistical Outlier',
}

export const DEFAULT_RULE_CONFIG: RuleConfig = {
  approvalLimit: 10000,
  splitWindowDays: 7,
  splitMinRatio: 0.75,
  splitMaxRatio: 0.999,
  duplicateWindowDays: 14,
  roundMultiple: 500,
  roundMinAmount: 1000,
  businessHourStart: 8,
  businessHourEnd: 18,
  outlierModifiedZ: 3.5,
  outlierIqrK: 1.5,
  minGroupSize: 8,
}

export const TRIAGE_STATUSES: TriageStatus[] = [
  'Open',
  'Investigating',
  'Confirmed Exception',
  'Cleared',
]
