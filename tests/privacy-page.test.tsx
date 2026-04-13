import { deletionStatusLabel, pendingCleanupSurfaces } from '@/lib/privacy'
import type { DeletionStatusRecord } from '@/types'

describe('privacy page helpers', () => {
  test('pendingCleanupSurfaces returns only surfaces not yet acknowledged', () => {
    const deletion: DeletionStatusRecord = {
      status: 'client_cleanup_pending',
      runId: 'run-1',
      backendClearedAt: 123,
      completedAt: null,
      requiredClientSurfaces: ['member_app', 'trainer_app'],
      clientCleanup: {
        member_app: { acknowledgedAt: 100 },
      },
    }

    expect(pendingCleanupSurfaces(deletion)).toEqual(['trainer_app'])
  })

  test('deletionStatusLabel reports verified completion directly', () => {
    const deletion: DeletionStatusRecord = {
      status: 'verified_complete',
      runId: 'run-2',
      backendClearedAt: 456,
      completedAt: 789,
      requiredClientSurfaces: ['member_app'],
      clientCleanup: {
        member_app: { acknowledgedAt: 700 },
      },
    }

    expect(deletionStatusLabel(deletion)).toBe('Verified complete')
  })

  test('deletionStatusLabel reports pending surfaces when cleanup is incomplete', () => {
    const deletion: DeletionStatusRecord = {
      status: 'client_cleanup_pending',
      runId: 'run-3',
      backendClearedAt: 999,
      completedAt: null,
      requiredClientSurfaces: ['member_app', 'trainer_app'],
      clientCleanup: {},
    }

    expect(deletionStatusLabel(deletion)).toContain('member_app')
    expect(deletionStatusLabel(deletion)).toContain('trainer_app')
  })
})
