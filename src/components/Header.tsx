interface HeaderProps {
  ledgerName: string | null
  onExportReport: () => void
  onExportCsv: () => void
  onPrint: () => void
  canExport: boolean
}

export function Header({ ledgerName, onExportReport, onExportCsv, onPrint, canExport }: HeaderProps) {
  return (
    <header className="no-print border-b border-slate-800 bg-[#0b1220] text-slate-100">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-4 px-4 py-4 md:flex-row md:items-center md:justify-between md:px-6">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-10 w-10 items-center justify-center rounded-md border border-emerald-400/40 bg-slate-900 text-sm font-bold tracking-wide text-emerald-300">
            FL
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight">ForensicLedger</h1>
              <span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-emerald-300">
                100% Client-Side — No Ledger Data Leaves Your Browser
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-400">
              Forensic accounting and financial anomaly workbench
              {ledgerName ? ` · ${ledgerName}` : ''}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!canExport}
            onClick={onExportReport}
            className="rounded-md bg-emerald-500 px-3 py-2 text-sm font-semibold text-slate-950 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Export Audit Report
          </button>
          <button
            type="button"
            disabled={!canExport}
            onClick={onExportCsv}
            className="rounded-md border border-slate-600 px-3 py-2 text-sm font-semibold text-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Export Flagged CSV
          </button>
          <button
            type="button"
            disabled={!canExport}
            onClick={onPrint}
            className="rounded-md border border-slate-600 px-3 py-2 text-sm font-semibold text-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Print Summary
          </button>
        </div>
      </div>
    </header>
  )
}
