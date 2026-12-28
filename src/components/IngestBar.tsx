import { useRef, useState } from 'react'
import { SAMPLE_DEFINITIONS, type SampleId } from '../data/samples'
import type { ColumnMapping, ColumnRole, ParsedTable } from '../types'
import { COLUMN_ROLES } from '../types'

const ROLE_LABELS: Record<ColumnRole, string> = {
  date: 'Date',
  amount: 'Amount',
  vendor: 'Vendor / Counterparty',
  account: 'Account / Category',
  invoiceId: 'Invoice / Ref ID',
  description: 'Description',
  approver: 'Approver / User',
}

interface IngestBarProps {
  activeSample: SampleId | null
  table: ParsedTable | null
  mapping: ColumnMapping
  fileName: string | null
  onLoadSample: (id: SampleId) => void
  onUpload: (file: File) => void
  onDownloadSample: (id: SampleId) => void
  onMappingChange: (role: ColumnRole, header: string | null) => void
}

export function IngestBar({
  activeSample,
  table,
  mapping,
  fileName,
  onLoadSample,
  onUpload,
  onDownloadSample,
  onMappingChange,
}: IngestBarProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragActive, setDragActive] = useState(false)

  const handleFiles = (files: FileList | null) => {
    const file = files?.[0]
    if (file) onUpload(file)
  }

  return (
    <section className="panel no-print p-4 md:p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex-1">
          <div className="section-label">Instant sample datasets</div>
          <div className="mt-2 grid gap-2 md:grid-cols-3">
            {SAMPLE_DEFINITIONS.map((sample) => (
              <div
                key={sample.id}
                className={`rounded-lg border p-3 ${
                  activeSample === sample.id ? 'border-emerald-600 bg-emerald-50' : 'border-slate-200 bg-slate-50'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onLoadSample(sample.id)}
                  className="text-left text-sm font-semibold text-slate-900"
                >
                  {sample.name}
                </button>
                <p className="mt-1 text-xs leading-5 text-slate-600">{sample.blurb}</p>
                <button
                  type="button"
                  onClick={() => onDownloadSample(sample.id)}
                  className="mt-2 text-xs font-semibold text-emerald-800 underline-offset-2 hover:underline"
                >
                  Download CSV
                </button>
              </div>
            ))}
          </div>
        </div>
        <div
          className={`dropzone flex min-h-[148px] w-full cursor-pointer flex-col items-center justify-center rounded-lg px-4 py-6 text-center lg:w-[280px] ${
            dragActive ? 'active' : ''
          }`}
          onDragOver={(event) => {
            event.preventDefault()
            setDragActive(true)
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(event) => {
            event.preventDefault()
            setDragActive(false)
            handleFiles(event.dataTransfer.files)
          }}
          onClick={() => inputRef.current?.click()}
        >
          <div className="text-sm font-semibold text-slate-800">Drop CSV or TSV</div>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            Parsed locally. Headers are mapped automatically and can be overridden.
          </p>
          {fileName ? <p className="mt-2 text-xs font-semibold text-emerald-800">{fileName}</p> : null}
          <input
            ref={inputRef}
            type="file"
            accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values"
            className="hidden"
            onChange={(event) => handleFiles(event.target.files)}
          />
        </div>
      </div>

      {table ? (
        <div className="mt-4 border-t border-slate-200 pt-4">
          <div className="section-label">Column mapping</div>
          <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
            {COLUMN_ROLES.map((role) => (
              <label key={role} className="text-xs font-semibold text-slate-600">
                {ROLE_LABELS[role]}
                <select
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm font-medium text-slate-800"
                  value={mapping[role] ?? ''}
                  onChange={(event) => onMappingChange(role, event.target.value || null)}
                >
                  <option value="">Unmapped</option>
                  {table.headers.map((header) => (
                    <option key={header} value={header}>
                      {header}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  )
}
