'use client'

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { getAuth, verifyPasswordResetCode } from 'firebase/auth'
import app from '@/lib/firebase'

const RESET_API_URL =
  'https://us-central1-kinetic-gym-2026-fb092.cloudfunctions.net/completePasswordReset'

/* ─── Password requirements ──────────────────────────────────────────────── */

const RULES = [
  { id: 'length', label: 'At least 8 characters', test: (p: string) => p.length >= 8 },
  { id: 'upper', label: 'One uppercase letter', test: (p: string) => /[A-Z]/.test(p) },
  { id: 'lower', label: 'One lowercase letter', test: (p: string) => /[a-z]/.test(p) },
  { id: 'number', label: 'One number', test: (p: string) => /[0-9]/.test(p) },
  {
    id: 'special',
    label: 'One special character',
    test: (p: string) => /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?`~]/.test(p),
  },
] as const

/* ─── Strength meter ─────────────────────────────────────────────────────── */

function getStrength(password: string): { level: number; label: string; color: string } {
  const passed = RULES.filter((r) => r.test(password)).length
  if (password.length === 0) return { level: 0, label: '', color: '' }
  if (passed <= 2) return { level: 1, label: 'Weak', color: '#ef4444' }
  if (passed <= 3) return { level: 2, label: 'Fair', color: '#f59e0b' }
  if (passed <= 4) return { level: 3, label: 'Good', color: '#3b82f6' }
  return { level: 4, label: 'Strong', color: '#D1FF26' }
}

/* ─── Icons ──────────────────────────────────────────────────────────────── */

function LockIcon() {
  return (
    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#D1FF26" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
      <circle cx="12" cy="16" r="1" />
    </svg>
  )
}

function CheckCircleIcon() {
  return (
    <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#D1FF26" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
    </svg>
  )
}

function EyeIcon({ open }: { open: boolean }) {
  if (open) {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    )
  }
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  )
}

function SpinnerIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="animate-spin">
      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
    </svg>
  )
}

/* ─── Main page content ──────────────────────────────────────────────────── */

function ResetPasswordContent() {
  const searchParams = useSearchParams()
  const oobCode = searchParams.get('oobCode') || ''
  const context = searchParams.get('context') || 'reset'

  const [verifying, setVerifying] = useState(true)
  const [email, setEmail] = useState('')
  const [verifyError, setVerifyError] = useState('')

  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)

  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [success, setSuccess] = useState(false)

  const isSetup = context === 'setup'
  const title = isSetup ? 'Set Your Password' : 'Reset Your Password'
  const subtitle = isSetup
    ? 'Create a secure password to activate your account'
    : 'Choose a new secure password for your account'

  // ── Verify oobCode on mount ──
  useEffect(() => {
    if (!oobCode) {
      setVerifyError('Invalid link. No reset code found.')
      setVerifying(false)
      return
    }
    const auth = getAuth(app)
    verifyPasswordResetCode(auth, oobCode)
      .then((userEmail) => {
        setEmail(userEmail)
        setVerifying(false)
      })
      .catch(() => {
        setVerifyError('This link has expired or is invalid. Please request a new password reset.')
        setVerifying(false)
      })
  }, [oobCode])

  const strength = useMemo(() => getStrength(password), [password])
  const allRulesPassed = useMemo(
    () => RULES.every((r) => r.test(password)),
    [password],
  )
  const passwordsMatch = password.length > 0 && password === confirmPassword
  const canSubmit = allRulesPassed && passwordsMatch && !submitting

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault()
      if (!canSubmit) return

      setSubmitting(true)
      setSubmitError('')

      try {
        const res = await fetch(RESET_API_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ oobCode, newPassword: password }),
        })

        const data = await res.json()

        if (!res.ok) {
          setSubmitError(data.error || 'Something went wrong. Please try again.')
          return
        }

        setSuccess(true)
      } catch {
        setSubmitError('Network error. Please check your connection and try again.')
      } finally {
        setSubmitting(false)
      }
    },
    [canSubmit, oobCode, password],
  )

  // ── Verifying state ──
  if (verifying) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-20">
        <SpinnerIcon />
        <p style={{ color: '#a1a1aa' }}>Verifying your reset link...</p>
      </div>
    )
  }

  // ── Invalid / expired link ──
  if (verifyError) {
    return (
      <div className="flex flex-col items-center text-center gap-6 py-12">
        <div
          style={{
            width: 80,
            height: 80,
            borderRadius: '50%',
            background: 'rgba(239,68,68,0.1)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <line x1="15" y1="9" x2="9" y2="15" />
            <line x1="9" y1="9" x2="15" y2="15" />
          </svg>
        </div>
        <div>
          <h2 style={{ color: '#f4f4f5', fontSize: 22, fontWeight: 700, margin: '0 0 8px' }}>
            Link Expired
          </h2>
          <p style={{ color: '#a1a1aa', fontSize: 14, maxWidth: 360, margin: '0 auto' }}>
            {verifyError}
          </p>
        </div>
        <p style={{ color: '#52525b', fontSize: 13 }}>
          Open the KINETIC app and tap &quot;Forgot Password&quot; to get a new link.
        </p>
      </div>
    )
  }

  // ── Success state ──
  if (success) {
    return (
      <div className="flex flex-col items-center text-center gap-6 py-12">
        <div
          style={{
            width: 96,
            height: 96,
            borderRadius: '50%',
            background: 'rgba(209,255,38,0.1)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            animation: 'pulse-glow 2s ease-in-out infinite',
          }}
        >
          <CheckCircleIcon />
        </div>
        <div>
          <h2 style={{ color: '#f4f4f5', fontSize: 24, fontWeight: 800, margin: '0 0 8px' }}>
            Password {isSetup ? 'Created' : 'Reset'}!
          </h2>
          <p style={{ color: '#a1a1aa', fontSize: 15, maxWidth: 360, margin: '0 auto' }}>
            Your password has been {isSetup ? 'set' : 'updated'} successfully.
            You can now sign in with your new password.
          </p>
        </div>
        <div
          style={{
            background: '#1e1e22',
            borderRadius: 12,
            padding: '16px 24px',
            border: '1px solid #27272a',
          }}
        >
          <p style={{ color: '#52525b', fontSize: 12, margin: '0 0 4px' }}>Account</p>
          <p style={{ color: '#f4f4f5', fontSize: 14, fontWeight: 600, margin: 0 }}>{email}</p>
        </div>
        <p style={{ color: '#52525b', fontSize: 13, marginTop: 8 }}>
          You can close this page and open the KINETIC app to sign in.
        </p>
      </div>
    )
  }

  // ── Password form ──
  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      {/* Header */}
      <div className="text-center">
        <div className="flex justify-center mb-4">
          <div
            style={{
              width: 72,
              height: 72,
              borderRadius: '50%',
              background: 'rgba(209,255,38,0.08)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <LockIcon />
          </div>
        </div>
        <h2 style={{ color: '#f4f4f5', fontSize: 24, fontWeight: 800, margin: '0 0 6px' }}>
          {title}
        </h2>
        <p style={{ color: '#a1a1aa', fontSize: 14, margin: 0 }}>{subtitle}</p>
        <div
          style={{
            display: 'inline-block',
            background: '#1e1e22',
            borderRadius: 8,
            padding: '6px 16px',
            marginTop: 12,
            border: '1px solid #27272a',
          }}
        >
          <span style={{ color: '#71717a', fontSize: 12 }}>Account: </span>
          <span style={{ color: '#f4f4f5', fontSize: 12, fontWeight: 600 }}>{email}</span>
        </div>
      </div>

      {/* New Password */}
      <div>
        <label
          htmlFor="password"
          style={{ display: 'block', color: '#a1a1aa', fontSize: 13, fontWeight: 600, marginBottom: 6, textTransform: 'uppercase', letterSpacing: 1 }}
        >
          New Password
        </label>
        <div style={{ position: 'relative' }}>
          <input
            id="password"
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            placeholder="Enter your new password"
            style={{
              width: '100%',
              padding: '14px 48px 14px 16px',
              background: '#0a0a0a',
              border: '1px solid #27272a',
              borderRadius: 12,
              color: '#f4f4f5',
              fontSize: 15,
              outline: 'none',
              transition: 'border-color 0.2s',
              boxSizing: 'border-box',
            }}
            onFocus={(e) => (e.target.style.borderColor = '#D1FF26')}
            onBlur={(e) => (e.target.style.borderColor = '#27272a')}
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            style={{
              position: 'absolute',
              right: 14,
              top: '50%',
              transform: 'translateY(-50%)',
              background: 'none',
              border: 'none',
              color: '#71717a',
              cursor: 'pointer',
              padding: 0,
              display: 'flex',
            }}
            tabIndex={-1}
          >
            <EyeIcon open={showPassword} />
          </button>
        </div>

        {/* Strength meter */}
        {password.length > 0 && (
          <div style={{ marginTop: 10 }}>
            <div style={{ display: 'flex', gap: 4, marginBottom: 4 }}>
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  style={{
                    flex: 1,
                    height: 4,
                    borderRadius: 2,
                    background: i <= strength.level ? strength.color : '#27272a',
                    transition: 'background 0.3s',
                  }}
                />
              ))}
            </div>
            <p style={{ color: strength.color, fontSize: 12, fontWeight: 600, margin: 0, textAlign: 'right' }}>
              {strength.label}
            </p>
          </div>
        )}
      </div>

      {/* Confirm Password */}
      <div>
        <label
          htmlFor="confirmPassword"
          style={{ display: 'block', color: '#a1a1aa', fontSize: 13, fontWeight: 600, marginBottom: 6, textTransform: 'uppercase', letterSpacing: 1 }}
        >
          Confirm Password
        </label>
        <div style={{ position: 'relative' }}>
          <input
            id="confirmPassword"
            type={showConfirm ? 'text' : 'password'}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            autoComplete="new-password"
            placeholder="Re-enter your password"
            style={{
              width: '100%',
              padding: '14px 48px 14px 16px',
              background: '#0a0a0a',
              border: `1px solid ${confirmPassword.length > 0 ? (passwordsMatch ? '#D1FF26' : '#ef4444') : '#27272a'}`,
              borderRadius: 12,
              color: '#f4f4f5',
              fontSize: 15,
              outline: 'none',
              transition: 'border-color 0.2s',
              boxSizing: 'border-box',
            }}
          />
          <button
            type="button"
            onClick={() => setShowConfirm(!showConfirm)}
            style={{
              position: 'absolute',
              right: 14,
              top: '50%',
              transform: 'translateY(-50%)',
              background: 'none',
              border: 'none',
              color: '#71717a',
              cursor: 'pointer',
              padding: 0,
              display: 'flex',
            }}
            tabIndex={-1}
          >
            <EyeIcon open={showConfirm} />
          </button>
        </div>
        {confirmPassword.length > 0 && !passwordsMatch && (
          <p style={{ color: '#ef4444', fontSize: 12, marginTop: 4, marginBottom: 0 }}>
            Passwords do not match
          </p>
        )}
      </div>

      {/* Requirements checklist */}
      <div
        style={{
          background: '#0a0a0a',
          borderRadius: 12,
          padding: '16px 20px',
          border: '1px solid #27272a',
        }}
      >
        <p
          style={{
            color: '#71717a',
            fontSize: 11,
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: 1.5,
            margin: '0 0 10px',
          }}
        >
          Requirements
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {RULES.map((rule) => {
            const passed = rule.test(password)
            return (
              <div key={rule.id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div
                  style={{
                    width: 18,
                    height: 18,
                    borderRadius: '50%',
                    background: passed ? 'rgba(209,255,38,0.15)' : 'rgba(113,113,122,0.1)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'all 0.2s',
                    flexShrink: 0,
                  }}
                >
                  {passed ? (
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#D1FF26" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  ) : (
                    <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#3f3f46' }} />
                  )}
                </div>
                <span style={{ color: passed ? '#D1FF26' : '#71717a', fontSize: 13, transition: 'color 0.2s' }}>
                  {rule.label}
                </span>
              </div>
            )
          })}
        </div>
      </div>

      {/* Password history notice */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: 10,
          padding: '12px 16px',
          background: 'rgba(245,158,11,0.06)',
          borderRadius: 10,
          border: '1px solid rgba(245,158,11,0.15)',
        }}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginTop: 1, flexShrink: 0 }}>
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
        <p style={{ color: '#a1a1aa', fontSize: 12, margin: 0, lineHeight: 1.5 }}>
          For security, you cannot reuse any of your <strong style={{ color: '#f4f4f5' }}>last 3 passwords</strong>.
        </p>
      </div>

      {/* Error */}
      {submitError && (
        <div
          style={{
            padding: '12px 16px',
            background: 'rgba(239,68,68,0.08)',
            borderRadius: 10,
            border: '1px solid rgba(239,68,68,0.2)',
          }}
        >
          <p style={{ color: '#ef4444', fontSize: 13, margin: 0 }}>{submitError}</p>
        </div>
      )}

      {/* Submit */}
      <button
        type="submit"
        disabled={!canSubmit}
        style={{
          width: '100%',
          padding: '15px 24px',
          background: canSubmit ? '#D1FF26' : '#27272a',
          color: canSubmit ? '#000' : '#52525b',
          fontSize: 15,
          fontWeight: 700,
          border: 'none',
          borderRadius: 12,
          cursor: canSubmit ? 'pointer' : 'not-allowed',
          transition: 'all 0.2s',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          letterSpacing: 0.5,
        }}
      >
        {submitting ? (
          <>
            <SpinnerIcon />
            {isSetup ? 'Setting Password...' : 'Resetting Password...'}
          </>
        ) : (
          isSetup ? 'Set Password' : 'Reset Password'
        )}
      </button>
    </form>
  )
}

/* ─── Page wrapper ───────────────────────────────────────────────────────── */

export default function ResetPasswordPage() {
  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#09090b',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '40px 20px',
        fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
      }}
    >
      {/* Subtle radial glow behind card */}
      <div
        style={{
          position: 'fixed',
          top: '30%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          width: 600,
          height: 600,
          background: 'radial-gradient(circle, rgba(209,255,38,0.03) 0%, transparent 70%)',
          pointerEvents: 'none',
        }}
      />

      <div style={{ width: '100%', maxWidth: 440, position: 'relative' }}>
        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background: '#D1FF26',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#000" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M6.5 6.5h11M6.5 17.5h11M2 12h3M19 12h3M6 12h12" />
                <circle cx="5" cy="6.5" r="2.5" />
                <circle cx="19" cy="6.5" r="2.5" />
                <circle cx="5" cy="17.5" r="2.5" />
                <circle cx="19" cy="17.5" r="2.5" />
              </svg>
            </div>
            <span
              style={{
                fontSize: 22,
                fontWeight: 900,
                fontStyle: 'italic',
                color: '#f4f4f5',
                letterSpacing: 1,
              }}
            >
              KINETIC
            </span>
          </div>
        </div>

        {/* Card */}
        <div
          style={{
            background: '#18181b',
            borderRadius: 20,
            padding: '40px 32px',
            border: '1px solid #27272a',
            boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5)',
          }}
        >
          <Suspense
            fallback={
              <div className="flex flex-col items-center justify-center gap-4 py-20">
                <SpinnerIcon />
                <p style={{ color: '#a1a1aa' }}>Loading...</p>
              </div>
            }
          >
            <ResetPasswordContent />
          </Suspense>
        </div>

        {/* Footer */}
        <div style={{ textAlign: 'center', marginTop: 24 }}>
          <p style={{ color: '#3f3f46', fontSize: 12, margin: 0 }}>
            © {new Date().getFullYear()} KINETIC Gym. All rights reserved.
          </p>
          <p style={{ color: '#27272a', fontSize: 11, margin: '6px 0 0' }}>
            Secure password reset powered by Firebase
          </p>
        </div>
      </div>

      {/* Global animation */}
      <style>{`
        @keyframes pulse-glow {
          0%, 100% { box-shadow: 0 0 0 0 rgba(209,255,38,0.2); }
          50% { box-shadow: 0 0 0 16px rgba(209,255,38,0); }
        }
        .animate-spin {
          animation: spin 1s linear infinite;
        }
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        input::placeholder {
          color: #3f3f46;
        }
      `}</style>
    </div>
  )
}
