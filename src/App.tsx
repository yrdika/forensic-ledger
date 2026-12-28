import { useMemo, useState } from 'react'
import { BenfordPanel } from './components/BenfordPanel'
import { Header } from './components/Header'
import { IngestBar } from './components/IngestBar'
import { KpiStrip } from './components/KpiStrip'
import { Methodology } from './components/Methodology'
import { PrintReport } from './components/PrintReport'
import { RulesPanel } from './components/RulesPanel'
import { VendorPanel } from './components/VendorPanel'
import { Workpaper } from './components/Workpaper'
import { SAMPLE_DEFINITIONS, generateSampleCsv, generateSampleTable, type SampleId } from './data/samples'
import { analyzeLedger } from './lib/analyze'
import { buildAuditReport, buildFlaggedCsv } from './lib/export'
import { downloadText, slugify } from './lib/format'
import { autoMapColumns, hashLedger, mappingIsReady, materializeTransactions } from './lib/mapping'
import { parseDelimited } from './lib/parse'
import { loadTriage, saveTriageRecord } from './lib/storage'
import {
  DEFAULT_RULE_CONFIG,
  type ColumnMapping,
  type ColumnRole,
  type LoadedLedger,
  type RuleConfig,
  type TriageMap,
  type TriageStatus,
} from './types'

export default function App() {
  const [ledger, setLedger] = useState<LoadedLedger | null>(null)
  const [mapping, setMapping] = useState<ColumnMapping>(autoMapColumns([]))
  const [config, setConfig] = useState<RuleConfig>(DEFAULT_RULE_CONFIG)
  const [activeSample, setActiveSample] = useState<SampleId | null>(null)
  const [fileName, setFileName] = useState<string | null>(null)
  const [order, setOrder] = useState<'first' | 'second'>('first')
  const [selectedDigit, setSelectedDigit] = useState<number | null>(null)
  const [selectedVendor, setSelectedVendor] = useState<string | null>(null)
  const [triage, setTriage] = useState<TriageMap>({})
  const [error, setError] = useState<string | null>(null)

  const transactions = useMemo(() => {
    if (!ledger || !mappingIsReady(mapping)) return []
    return materializeTransactions(ledger.table, mapping, ledger.key)
  }, [ledger, mapping])

  const analysis = useMemo(() => analyzeLedger(transactions, config), [transactions, config])

  const loadSample = (id: SampleId) => {
    const definition = SAMPLE_DEFINITIONS.find((sample) => sample.id === id)
    const table = generateSampleTable(id)
    const nextMapping = autoMapColumns(table.headers)
    const key = `sample-${id}`
    setLedger({
      key,
      name: definition?.name ?? id,
      source: 'sample',
      table,
      mapping: nextMapping,
    })
    setMapping(nextMapping)
    setActiveSample(id)
    setFileName(null)
    setSelectedDigit(null)
    setSelectedVendor(null)
    setTriage(loadTriage(key))
    setError(null)
  }

  const uploadFile = async (file: File) => {
    try {
      const text = await file.text()
      const table = parseDelimited(text)
      if (table.headers.length === 0 || table.rows.length === 0) {
        setError('The file did not contain a usable header row and data rows.')
        return
      }
      const nextMapping = autoMapColumns(table.headers)
      const key = hashLedger(file.name, table)
      setLedger({
        key,
        name: file.name,
        source: 'upload',
        table,
        mapping: nextMapping,
      })
      setMapping(nextMapping)
      setActiveSample(null)
      setFileName(file.name)
      setSelectedDigit(null)
      setSelectedVendor(null)
      setTriage(loadTriage(key))
      setError(mappingIsReady(nextMapping) ? null : 'Map Date, Amount, and Vendor to run the forensic tests.')
    } catch {
      setError('The file could not be read in the browser.')
    }
  }

  const updateTriage = (transactionId: string, patch: { status?: TriageStatus; notes?: string }) => {
    if (!ledger) return
    setTriage(saveTriageRecord(ledger.key, transactionId, patch))
  }

  const exportReport = () => {
    if (!ledger) return
    const markdown = buildAuditReport({
      ledgerName: ledger.name,
      generatedAt: new Date(),
      config,
      analysis,
      transactions,
      triage,
    })
    downloadText(`${slugify(ledger.name)}-audit-exception-report.md`, markdown, 'text/markdown')
  }

  const exportCsv = () => {
    if (!ledger) return
    downloadText(
      `${slugify(ledger.name)}-flagged-transactions.csv`,
      buildFlaggedCsv(transactions, analysis.flags, triage),
      'text/csv',
    )
  }

  return (
    <div className="workbench-shell">
      <Header
        ledgerName={ledger?.name ?? null}
        canExport={Boolean(ledger && transactions.length > 0)}
        onExportReport={exportReport}
        onExportCsv={exportCsv}
        onPrint={() => window.print()}
      />

      <main className="mx-auto flex max-w-[1440px] flex-col gap-4 px-4 py-4 md:px-6 md:py-6">
        <IngestBar
          activeSample={activeSample}
          table={ledger?.table ?? null}
          mapping={mapping}
          fileName={fileName}
          onLoadSample={loadSample}
          onUpload={uploadFile}
          onDownloadSample={(id) => {
            const definition = SAMPLE_DEFINITIONS.find((sample) => sample.id === id)
            downloadText(`${id}-sample-ledger.csv`, generateSampleCsv(id), 'text/csv')
            if (!definition) return
          }}
          onMappingChange={(role: ColumnRole, header: string | null) => {
            setMapping((current) => ({ ...current, [role]: header }))
          }}
        />

        {error ? (
          <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">{error}</div>
        ) : null}

        {!ledger ? (
          <section className="panel p-8 text-center">
            <div className="section-label">Ready for examination</div>
            <h2 className="mt-2 text-2xl font-semibold text-slate-900">Load a ledger to open the workbench</h2>
            <p className="mx-auto mt-2 max-w-2xl text-sm leading-6 text-slate-600">
              Start with Apex Corp to see seeded anomalies, Meridian for procurement fraud patterns, or the clean
              baseline to compare Benford-conforming books. All parsing, statistics, and scoring stay in this browser.
            </p>
            <button
              type="button"
              onClick={() => loadSample('apex')}
              className="mt-5 rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
            >
              Load Apex Corp Q4 General Ledger
            </button>
          </section>
        ) : transactions.length === 0 ? (
          <section className="panel p-6 text-sm text-slate-600">
            Map Date, Amount, and Vendor to materialize transactions and run the forensic tests.
          </section>
        ) : (
          <>
            <KpiStrip analysis={analysis} />
            <div className="grid gap-4 xl:grid-cols-[1.35fr_0.85fr]">
              <BenfordPanel
                first={analysis.benfordFirst}
                second={analysis.benfordSecond}
                order={order}
                selectedDigit={selectedDigit}
                transactions={transactions}
                onOrderChange={setOrder}
                onSelectDigit={setSelectedDigit}
              />
              <RulesPanel
                config={config}
                summary={analysis.summary}
                onChange={(patch) => setConfig((current) => ({ ...current, ...patch }))}
              />
            </div>
            <VendorPanel
              vendors={analysis.vendors}
              selectedVendor={selectedVendor}
              transactions={transactions}
              flags={analysis.flags}
              onSelect={setSelectedVendor}
            />
            <Workpaper
              transactions={transactions}
              flags={analysis.flags}
              triage={triage}
              onTriageChange={updateTriage}
            />
            <Methodology />
            <PrintReport ledgerName={ledger.name} analysis={analysis} />
          </>
        )}
      </main>
    </div>
  )
}
