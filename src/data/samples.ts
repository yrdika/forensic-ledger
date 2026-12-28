import { createRng, logUniform, pick, randInt, roundCents } from '../lib/rng'
import { tableToCsv } from '../lib/parse'
import type { ParsedTable } from '../types'
import { parseDelimited } from '../lib/parse'

export const SAMPLE_HEADERS = [
  'Date',
  'Amount',
  'Vendor',
  'Account',
  'Invoice ID',
  'Description',
  'Approver',
]

export type SampleId = 'apex' | 'meridian' | 'clean'

export interface SampleDefinition {
  id: SampleId
  name: string
  blurb: string
  seed: number
}

export const SAMPLE_DEFINITIONS: SampleDefinition[] = [
  {
    id: 'apex',
    name: 'Apex Corp Q4 General Ledger',
    blurb: '~1,200 GL postings with Benford distortion, split invoices, duplicates, round consulting fees, and weekend entries.',
    seed: 20261004,
  },
  {
    id: 'meridian',
    name: 'Meridian Supply Chain AP Ledger',
    blurb: '~800 procurement payments with supplier invoice splitting, duplicate payment attempts, and price outliers.',
    seed: 20261118,
  },
  {
    id: 'clean',
    name: 'Clean Baseline Ledger',
    blurb: '~1,000 Benford-compliant weekday transactions for contrast against anomalous books.',
    seed: 20261201,
  },
]

const APEX_VENDORS = [
  'Northbridge Advisory LLC',
  'Helios Facilities Group',
  'Pinnacle Staffing Inc',
  'Redcedar Logistics',
  'Vesper Consulting',
  'Oak & Iron Supplies',
  'Lumen Office Systems',
  'Harbor Freight Partners',
  'Sable Insurance Brokers',
  'Kiteworks Software',
  'Marlow Legal LLP',
  'Brightline Travel',
  'Copperleaf Catering',
  'Nimbus Cloud Hosting',
  'Fieldstone Maintenance',
  'Aperture Media Buy',
  'Quarry Bank Fees',
  'Solstice Utilities',
  'Pioneer Packaging',
  'Westbridge Security',
  'Elm Street Realty',
  'Cascade Telecom',
  'Ironwood Fleet',
  'Paperlane Print',
  'Goodwin Payroll Tax',
  'Hearth Benefits Admin',
  'Summit Lab Services',
  'Bluebird Couriers',
  'Ridgeway Training',
  'Atlas Equipment Lease',
]

const APEX_ACCOUNTS = [
  '6100 Professional Fees',
  '6200 Facilities',
  '6300 Travel',
  '6400 IT Services',
  '6500 Office Supplies',
  '6600 Logistics',
  '6700 Insurance',
  '6800 Marketing',
  '7100 Temporary Labor',
  '7200 Consulting',
]

const APEX_APPROVERS = ['A. Chen', 'M. Okonkwo', 'R. Patel', 'S. Alvarez', 'J. Brennan', 'L. Cho']

const MERIDIAN_VENDORS = [
  'Northline Steel Co',
  'Pacific Resin Ltd',
  'Helio Components',
  'Amber Road Freight',
  'Kestrel Fasteners',
  'Voss Packaging',
  'Red Oak Timber',
  'Sierra Circuit Boards',
  'Mesa Chemical Supply',
  'Orchard Bearings',
  'Lakeshore Cartons',
  'Pinnacle Polymers',
  'Ironclad Castings',
  'Blue Harbor Adhesives',
  'Cobalt Wire Works',
  'Granite Pallet Co',
  'Summit Safety Gear',
  'Fairwind Motors',
  'Nadir Optics',
  'Westfork Labels',
]

const MERIDIAN_ACCOUNTS = [
  '5100 Direct Materials',
  '5200 Packaging',
  '5300 Inbound Freight',
  '5400 MRO Supplies',
  '5500 Contract Manufacturing',
]

const CLEAN_VENDORS = [
  'Alder Market',
  'Birch Street Cafe',
  'Cedar Legal',
  'Drift Office',
  'Evergreen Fuel',
  'Fulton Hardware',
  'Glen Paper',
  'Hollis Electric',
  'Inlet Shipping',
  'Juniper Cloud',
  'Keel Insurance',
  'Larkspur Travel',
  'Maple Payroll',
  'Nash Cleaning',
  'Orion Telecom',
  'Pebble Print',
  'Quill Stationery',
  'Rowan Security',
  'Saffron Catering',
  'Thistle Software',
  'Umber Maintenance',
  'Violet Media',
  'Willow Bank',
  'Yarrow Labs',
]

const CLEAN_ACCOUNTS = [
  'Operating Expenses',
  'Professional Services',
  'Occupancy',
  'Technology',
  'Travel',
  'Supplies',
]

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

function formatStamp(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function weekdayDate(rng: () => number, year: number, month: number, dayMin: number, dayMax: number): Date {
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const day = randInt(rng, dayMin, dayMax)
    const date = new Date(year, month, day, randInt(rng, 8, 17), randInt(rng, 0, 59))
    const weekday = date.getDay()
    if (weekday !== 0 && weekday !== 6) return date
  }
  return new Date(year, month, dayMin, 10, 0)
}

function weekendOrLate(rng: () => number, year: number, month: number): Date {
  const day = randInt(rng, 1, 27)
  const date = new Date(year, month, day)
  if (rng() < 0.55) {
    const saturdayOffset = (6 - date.getDay() + 7) % 7
    date.setDate(date.getDate() + saturdayOffset)
    date.setHours(randInt(rng, 9, 16), randInt(rng, 0, 59), 0, 0)
    return date
  }
  date.setHours(rng() < 0.5 ? randInt(rng, 19, 23) : randInt(rng, 0, 6), randInt(rng, 0, 59), 0, 0)
  return date
}

function biasedAmount(rng: () => number): number {
  const leading = pick(rng, [5, 7, 8, 8, 9, 9, 9])
  const rest = rng()
  const magnitude = pick(rng, [2, 2, 3, 3, 3, 4])
  const significand = leading + rest
  return roundCents(significand * 10 ** (magnitude - 1))
}

function invoiceId(prefix: string, index: number): string {
  return `${prefix}-${String(index).padStart(5, '0')}`
}

function toTable(rows: string[][]): ParsedTable {
  return parseDelimited(tableToCsv(SAMPLE_HEADERS, rows))
}

function generateApexRows(): string[][] {
  const rng = createRng(20261004)
  const rows: string[][] = []
  let seq = 1

  const push = (
    date: Date,
    amount: number,
    vendor: string,
    account: string,
    description: string,
    approver: string,
    invoice?: string,
  ) => {
    rows.push([
      formatStamp(date),
      amount.toFixed(2),
      vendor,
      account,
      invoice ?? invoiceId('APX', seq),
      description,
      approver,
    ])
    seq += 1
  }

  for (let i = 0; i < 1070; i += 1) {
    const month = pick(rng, [9, 10, 11])
    const date = weekdayDate(rng, 2025, month, 1, 27)
    const vendor = pick(rng, APEX_VENDORS.filter((name) => name !== 'Northbridge Advisory LLC'))
    const amount = rng() < 0.38 ? biasedAmount(rng) : roundCents(logUniform(rng, 40, 40000))
    push(
      date,
      amount,
      vendor,
      pick(rng, APEX_ACCOUNTS),
      pick(rng, ['Monthly services', 'Operating charge', 'Vendor invoice', 'Recurring fee', 'Project cost']),
      pick(rng, APEX_APPROVERS),
    )
  }

  const splitVendors = [
    { vendor: 'Helios Facilities Group', account: '6200 Facilities', amounts: [9120, 9488.5, 8760, 9340] },
    { vendor: 'Pinnacle Staffing Inc', account: '7100 Temporary Labor', amounts: [8890, 9650.25, 9015] },
    { vendor: 'Redcedar Logistics', account: '6600 Logistics', amounts: [8420.4, 9188, 9775.1, 8566] },
    { vendor: 'Vesper Consulting', account: '7200 Consulting', amounts: [7995, 8120, 8450] },
  ]
  splitVendors.forEach((cluster, clusterIndex) => {
    cluster.amounts.forEach((amount, index) => {
      const date = new Date(2025, 10, 3 + clusterIndex * 4 + index, 11, 15 + index)
      push(date, amount, cluster.vendor, cluster.account, 'Scoped statement just under approval limit', 'R. Patel')
    })
  })

  for (let i = 0; i < 18; i += 1) {
    const amount = pick(rng, [5000, 7500, 10000, 12500, 15000, 20000, 25000])
    const date = weekdayDate(rng, 2025, pick(rng, [9, 10, 11]), 2, 26)
    push(
      date,
      amount,
      i % 2 === 0 ? 'Northbridge Advisory LLC' : 'Vesper Consulting',
      '7200 Consulting',
      'Advisory retainer — round fee',
      'A. Chen',
    )
  }

  push(
    new Date(2025, 10, 8, 21, 40),
    25000,
    'Northbridge Advisory LLC',
    '7200 Consulting',
    'Weekend advisory retainer',
    'A. Chen',
    'APX-NB-WEEKEND',
  )
  push(
    new Date(2025, 10, 11, 10, 5),
    18440.0,
    'Northbridge Advisory LLC',
    '7200 Consulting',
    'Original advisory invoice',
    'A. Chen',
    'APX-NB-DUP',
  )
  push(
    new Date(2025, 10, 13, 16, 22),
    18440.0,
    'Northbridge Advisory LLC',
    '7200 Consulting',
    'Duplicate advisory invoice',
    'A. Chen',
    'APX-NB-DUP',
  )
  ;[9125, 9340, 8875].forEach((amount, index) => {
    push(
      new Date(2025, 11, 2 + index, 14, 10),
      amount,
      'Northbridge Advisory LLC',
      '7200 Consulting',
      'Split advisory statement under approval limit',
      'A. Chen',
    )
  })
  push(
    new Date(2025, 9, 16, 11, 30),
    186500,
    'Northbridge Advisory LLC',
    '7200 Consulting',
    'Out-of-pattern success fee',
    'A. Chen',
  )

  for (let i = 0; i < 48; i += 1) {
    const amount = roundCents(22000 + rng() * 28000)
    const date = weekdayDate(rng, 2025, pick(rng, [9, 10, 11]), 2, 26)
    push(
      date,
      amount,
      'Northbridge Advisory LLC',
      '7200 Consulting',
      'Strategic advisory milestone',
      'A. Chen',
    )
  }

  const duplicateSeeds = [
    { vendor: 'Lumen Office Systems', amount: 2488.19, invoice: 'APX-DUP-1001' },
    { vendor: 'Harbor Freight Partners', amount: 1760, invoice: 'APX-DUP-1002' },
    { vendor: 'Kiteworks Software', amount: 4320.5, invoice: 'APX-DUP-1003' },
    { vendor: 'Marlow Legal LLP', amount: 6100, invoice: 'APX-DUP-1004' },
  ]
  duplicateSeeds.forEach((seed, index) => {
    const first = new Date(2025, 9, 8 + index, 10, 12)
    const second = new Date(2025, 9, 12 + index, 15, 40)
    push(first, seed.amount, seed.vendor, '6400 IT Services', 'Original invoice', 'M. Okonkwo', seed.invoice)
    push(second, seed.amount, seed.vendor, '6400 IT Services', 'Possible duplicate posting', 'M. Okonkwo', seed.invoice)
  })

  for (let i = 0; i < 8; i += 1) {
    const vendor = pick(rng, ['Oak & Iron Supplies', 'Copperleaf Catering', 'Paperlane Print'])
    const amount = roundCents(320 + rng() * 900)
    const first = new Date(2025, 11, 2 + i, 9, 20)
    const second = new Date(2025, 11, 5 + i, 14, 5)
    push(first, amount, vendor, '6500 Office Supplies', 'Repeat vendor charge', 'S. Alvarez')
    push(second, amount, vendor, '6500 Office Supplies', 'Repeat vendor charge', 'S. Alvarez')
  }

  for (let i = 0; i < 42; i += 1) {
    const date = weekendOrLate(rng, 2025, pick(rng, [9, 10, 11]))
    push(
      date,
      roundCents(logUniform(rng, 80, 8000)),
      pick(rng, APEX_VENDORS),
      pick(rng, APEX_ACCOUNTS),
      'Off-cycle posting',
      pick(rng, APEX_APPROVERS),
    )
  }

  return rows
}

function generateMeridianRows(): string[][] {
  const rng = createRng(20261118)
  const rows: string[][] = []
  let seq = 1

  const push = (
    date: Date,
    amount: number,
    vendor: string,
    account: string,
    description: string,
    approver: string,
    invoice?: string,
  ) => {
    rows.push([
      formatStamp(date),
      amount.toFixed(2),
      vendor,
      account,
      invoice ?? invoiceId('MER', seq),
      description,
      approver,
    ])
    seq += 1
  }

  for (let i = 0; i < 720; i += 1) {
    const month = pick(rng, [6, 7, 8, 9])
    const date = weekdayDate(rng, 2025, month, 1, 27)
    const vendor = pick(rng, MERIDIAN_VENDORS)
    const amount = roundCents(logUniform(rng, 180, 18000))
    push(
      date,
      amount,
      vendor,
      pick(rng, MERIDIAN_ACCOUNTS),
      pick(rng, ['PO receipt', 'Supplier invoice', 'Freight bill', 'MRO replenishment']),
      pick(rng, ['P. Singh', 'D. Romero', 'K. Walsh', 'N. Ibrahim']),
    )
  }

  const splitClusters = [
    { vendor: 'Helio Components', amounts: [9280, 9410.75, 8875] },
    { vendor: 'Pinnacle Polymers', amounts: [7990, 8650, 9122.4, 8344] },
    { vendor: 'Ironclad Castings', amounts: [9540, 9688.2, 9011] },
  ]
  splitClusters.forEach((cluster, clusterIndex) => {
    cluster.amounts.forEach((amount, index) => {
      push(
        new Date(2025, 8, 4 + clusterIndex * 5 + index, 13, 10),
        amount,
        cluster.vendor,
        '5100 Direct Materials',
        'Split PO release under buyer limit',
        'D. Romero',
      )
    })
  })

  const duplicatePayments = [
    { vendor: 'Northline Steel Co', amount: 12880.45, invoice: 'MER-PAY-4401' },
    { vendor: 'Pacific Resin Ltd', amount: 6422, invoice: 'MER-PAY-4402' },
    { vendor: 'Sierra Circuit Boards', amount: 9104.18, invoice: 'MER-PAY-4403' },
    { vendor: 'Amber Road Freight', amount: 2330.6, invoice: 'MER-PAY-4404' },
    { vendor: 'Mesa Chemical Supply', amount: 4875, invoice: 'MER-PAY-4405' },
  ]
  duplicatePayments.forEach((seed, index) => {
    push(new Date(2025, 7, 6 + index, 9, 30), seed.amount, seed.vendor, '5100 Direct Materials', 'AP payment', 'K. Walsh', seed.invoice)
    push(new Date(2025, 7, 8 + index, 16, 5), seed.amount, seed.vendor, '5100 Direct Materials', 'Duplicate payment attempt', 'K. Walsh', seed.invoice)
  })

  const controlledOutliers = [
    { vendor: 'Orion Precision Tools', base: 1260, spike: 18650 },
    { vendor: 'Sable Alloy Works', base: 2480, spike: 31240 },
    { vendor: 'Red Oak Fastener Mill', base: 875, spike: 22400 },
  ]
  controlledOutliers.forEach((series, seriesIndex) => {
    for (let i = 0; i < 12; i += 1) {
      push(
        weekdayDate(rng, 2025, 6 + (i % 3), 2, 26),
        roundCents(series.base + i * 11.4 + rng() * 6),
        series.vendor,
        '5400 MRO Supplies',
        'Trailing receipt in normal price band',
        'P. Singh',
      )
    }
    push(
      new Date(2025, 9, 9 + seriesIndex, 10, 45),
      series.spike,
      series.vendor,
      '5400 MRO Supplies',
      'Unit price far above trailing receipts',
      'P. Singh',
    )
  })

  for (let i = 0; i < 16; i += 1) {
    push(
      weekendOrLate(rng, 2025, pick(rng, [7, 8, 9])),
      roundCents(logUniform(rng, 200, 20000)),
      pick(rng, MERIDIAN_VENDORS),
      pick(rng, MERIDIAN_ACCOUNTS),
      'Weekend receiving posting',
      'N. Ibrahim',
    )
  }

  return rows
}

function generateCleanRows(): string[][] {
  const rng = createRng(20261201)
  const rows: string[][] = []
  for (let i = 0; i < 1000; i += 1) {
    const month = pick(rng, [0, 1, 2, 3, 4, 5])
    const date = weekdayDate(rng, 2025, month, 1, 27)
    let amount = roundCents(logUniform(rng, 12, 120000))
    if (amount >= 7500 && amount < 10000) amount = roundCents(amount + 2800)
    rows.push([
      formatStamp(date),
      amount.toFixed(2),
      pick(rng, CLEAN_VENDORS),
      pick(rng, CLEAN_ACCOUNTS),
      invoiceId('CLN', i + 1),
      'Ordinary operating disbursement',
      pick(rng, ['C. Nguyen', 'E. Brooks', 'F. Haddad', 'G. Klein']),
    ])
  }
  return rows
}

export function generateSampleTable(id: SampleId): ParsedTable {
  if (id === 'apex') return toTable(generateApexRows())
  if (id === 'meridian') return toTable(generateMeridianRows())
  return toTable(generateCleanRows())
}

export function generateSampleCsv(id: SampleId): string {
  const table = generateSampleTable(id)
  return tableToCsv(table.headers, table.rows)
}
