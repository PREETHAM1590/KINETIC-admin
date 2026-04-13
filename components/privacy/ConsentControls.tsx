'use client'

import React from 'react'
import { KineticCard } from '@/components/KineticCard'
import { deletionStatusLabel, pendingCleanupSurfaces, type ConsentHistoryEntry } from '@/lib/privacy'
import type { DeletionStatusRecord, DsarExportRecord, UserConsentRecord } from '@/types'

type Props = {
  consent: UserConsentRecord | null
  deletion: DeletionStatusRecord | null
  exports: DsarExportRecord[]
  history: ConsentHistoryEntry[]
  isLoading: boolean
  onRefresh: () => void
}

function ReadOnlyToggle({ label, checked }: { label: string; checked: boolean }) {
  return (
    <div className="flex items-center justify-between py-2">
      <span className="text-sm text-[#d4d4d8]">{label}</span>
      <span
        className={`text-xs px-2 py-1 rounded-full ${
          checked ? 'bg-[#365314] text-[#D1FF26]' : 'bg-[#27272a] text-[#71717a]'
        }`}
      >
        {checked ? 'ON' : 'OFF'}
      </span>
    </div>
  )
}

export function ConsentControls({ consent, deletion, exports, history, isLoading, onRefresh }: Props) {
  const pendingCleanup = pendingCleanupSurfaces(deletion)

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
      <KineticCard className="xl:col-span-1">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-[#f4f4f5]">Consent Snapshot</h2>
          <button
            onClick={onRefresh}
            className="text-xs px-3 py-1.5 rounded-lg bg-[#27272a] text-[#f4f4f5] hover:bg-[#3f3f46]"
          >
            Refresh
          </button>
        </div>

        {isLoading ? (
          <p className="text-sm text-[#71717a]">Loading consent data...</p>
        ) : (
          <>
            <ReadOnlyToggle label="Analytics" checked={Boolean(consent?.analyticsEnabled)} />
            <ReadOnlyToggle label="Marketing" checked={Boolean(consent?.marketingEnabled)} />
            <ReadOnlyToggle label="Crash Reporting" checked={consent?.crashReportingEnabled ?? true} />
            <p className="text-xs text-[#71717a] mt-2">Version: {consent?.version ?? 1}</p>
            <p className="text-xs text-[#71717a]">Source: {consent?.source ?? 'unknown'}</p>
          </>
        )}
      </KineticCard>

      <KineticCard className="xl:col-span-1">
        <h2 className="text-base font-semibold text-[#f4f4f5] mb-4">Deletion Lifecycle</h2>
        {isLoading ? (
          <p className="text-sm text-[#71717a]">Loading deletion status...</p>
        ) : (
          <>
            <p className="text-sm text-[#f4f4f5]">{deletionStatusLabel(deletion)}</p>
            <p className="text-xs text-[#71717a] mt-2">Run ID: {deletion?.runId ?? 'not started'}</p>
            {pendingCleanup.length > 0 && (
              <p className="text-xs text-amber-300 mt-2">Pending surfaces: {pendingCleanup.join(', ')}</p>
            )}
          </>
        )}
      </KineticCard>

      <KineticCard className="xl:col-span-1">
        <h2 className="text-base font-semibold text-[#f4f4f5] mb-4">DSAR Exports</h2>
        {exports.length === 0 ? (
          <p className="text-sm text-[#71717a]">No exports found.</p>
        ) : (
          <div className="space-y-2">
            {exports.map((record) => (
              <div key={record.id} className="rounded-lg border border-[#27272a] p-2.5">
                <p className="text-xs text-[#f4f4f5]">{record.id}</p>
                <p className="text-xs text-[#71717a]">{record.status} • {record.format.toUpperCase()}</p>
              </div>
            ))}
          </div>
        )}

        <h3 className="text-sm font-semibold text-[#f4f4f5] mt-5 mb-2">Consent History</h3>
        {history.length === 0 ? (
          <p className="text-xs text-[#71717a]">No consent history entries.</p>
        ) : (
          <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
            {history.map((entry) => (
              <div key={entry.id} className="rounded-lg bg-[#18181b] border border-[#27272a] p-2.5">
                <p className="text-xs text-[#f4f4f5]">{entry.source ?? 'unknown source'}</p>
                <p className="text-[11px] text-[#71717a]">changedAt: {entry.changedAt ?? 'n/a'}</p>
              </div>
            ))}
          </div>
        )}
      </KineticCard>
    </div>
  )
}
