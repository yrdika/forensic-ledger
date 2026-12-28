import { describe, expect, it } from 'vitest'
import { autoMapColumns, mappingIsReady, materializeTransactions } from './mapping'
import { parseAmount, parseDate, parseDelimited } from './parse'

describe('CSV ingestion and mapping', () => {
  it('parses quoted CSV and TSV', () => {
    const csv = parseDelimited('Date,Amount,Vendor,Memo\n2025-10-01,"1,234.50",Acme,"Fee, monthly"\n')
    expect(csv.headers).toEqual(['Date', 'Amount', 'Vendor', 'Memo'])
    expect(csv.rows[0]).toEqual(['2025-10-01', '1,234.50', 'Acme', 'Fee, monthly'])

    const tsv = parseDelimited('Date\tAmount\tVendor\n2025-10-01\t88.1\tAcme\n')
    expect(tsv.delimiter).toBe('\t')
    expect(tsv.rows[0]?.[2]).toBe('Acme')
  })

  it('parses currency amounts and accounting negatives', () => {
    expect(parseAmount('$1,234.56')).toBe(1234.56)
    expect(parseAmount('(250.00)')).toBe(-250)
    expect(parseAmount('-18.2')).toBe(-18.2)
    expect(parseAmount('n/a')).toBeNull()
  })

  it('parses ISO and US dates with optional time', () => {
    const iso = parseDate('2025-11-08 21:15')
    expect(iso.hasTime).toBe(true)
    expect(iso.date?.getHours()).toBe(21)
    const us = parseDate('11/8/2025')
    expect(us.hasTime).toBe(false)
    expect(us.date?.getMonth()).toBe(10)
  })

  it('auto-maps common ledger headers and materializes transactions', () => {
    const table = parseDelimited(
      'Posting Date,Invoice Amount,Supplier Name,GL Account,Invoice Number,Memo,Posted By\n2025-10-04 14:32,9120.00,Helios Facilities,6200 Facilities,APX-1,Split,R. Patel\n',
    )
    const mapping = autoMapColumns(table.headers)
    expect(mapping.date).toBe('Posting Date')
    expect(mapping.amount).toBe('Invoice Amount')
    expect(mapping.vendor).toBe('Supplier Name')
    expect(mapping.account).toBe('GL Account')
    expect(mapping.invoiceId).toBe('Invoice Number')
    expect(mappingIsReady(mapping)).toBe(true)
    const rows = materializeTransactions(table, mapping, 'demo')
    expect(rows).toHaveLength(1)
    expect(rows[0]?.amount).toBe(9120)
    expect(rows[0]?.vendor).toBe('Helios Facilities')
  })
})
