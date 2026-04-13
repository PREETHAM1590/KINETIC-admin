'use client'

import React, { useMemo, useState } from 'react'
import { Loader2, ShieldAlert } from 'lucide-react'
import { useAuth } from '@/components/AuthProvider'
import { ConsentControls } from '@/components/privacy/ConsentControls'
import { KineticCard } from '@/components/KineticCard'
import {
  loadPrivacyPanelData,
  requestDsarExport,
  type PrivacyPanelData,
} from '@/lib/privacy'

const EMPTY_PANEL: PrivacyPanelData = {
  consent: null,
  deletion: null,
  exports: [],
  consentHistory: [],
}

export default function PrivacyPage() {
  const { user, isLoading } = useAuth()
  const [targetUid, setTargetUid] = useState('')
  const [loadingPanel, setLoadingPanel] = useState(false)
  const [panel, setPanel] = useState<PrivacyPanelData>(EMPTY_PANEL)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const effectiveUid = useMemo(() => targetUid.trim(), [targetUid])

  if (isLoading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-screen">
        <Loader2 className="w-6 h-6 animate-spin text-[#D1FF26]" />
      </div>
    )
  }

  if (!user) {
    return null
  }

  async function refresh() {
    if (!effectiveUid) {
      setError('Enter a user UID to inspect privacy state.')
      return
    }

    setLoadingPanel(true)
    setError(null)
    setMessage(null)
    try {
      const next = await loadPrivacyPanelData(effectiveUid)
      setPanel(next)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load privacy data')
    } finally {
      setLoadingPanel(false)
    }
  }

  async function triggerOwnExport() {
    setError(null)
    setMessage(null)
    try {
      const exportId = await requestDsarExport('json')
      setMessage(exportId ? `DSAR export requested: ${exportId}` : 'DSAR export requested')
      if (effectiveUid) {
        await refresh()
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to request DSAR export')
    }
  }

  return (
    <div className="p-6 min-h-screen">
      <div className="mb-6">
        <h1 className="text-2xl font-black italic text-[#f4f4f5]">Privacy Operations</h1>
        <p className="text-sm text-[#71717a] mt-0.5">
          Consent visibility, DSAR status, and deletion lifecycle checks.
        </p>
      </div>

      <KineticCard className="mb-6">
        <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_auto] gap-3 items-end">
          <div>
            <label className="text-xs font-medium text-[#71717a] block mb-1.5">Target User UID</label>
            <input
              value={targetUid}
              onChange={(e) => setTargetUid(e.target.value)}
              className="w-full bg-[#27272a] border border-[#3f3f46] rounded-xl px-3 py-2.5 text-sm text-[#f4f4f5]"
              placeholder="Paste member or trainer UID"
            />
          </div>
          <button
            onClick={refresh}
            className="px-4 py-2.5 rounded-xl bg-[#D1FF26] text-black font-medium text-sm"
          >
            Load Privacy State
          </button>
          <button
            onClick={triggerOwnExport}
            className="px-4 py-2.5 rounded-xl bg-[#27272a] text-[#f4f4f5] font-medium text-sm border border-[#3f3f46]"
          >
            Request My DSAR
          </button>
        </div>
      </KineticCard>

      {error && (
        <div className="mb-4 flex items-center gap-2 text-red-400 text-sm">
          <ShieldAlert className="w-4 h-4" />
          {error}
        </div>
      )}

      {message && <p className="mb-4 text-sm text-[#D1FF26]">{message}</p>}

      <ConsentControls
        consent={panel.consent}
        deletion={panel.deletion}
        exports={panel.exports}
        history={panel.consentHistory}
        isLoading={loadingPanel}
        onRefresh={refresh}
      />
    </div>
  )
}
