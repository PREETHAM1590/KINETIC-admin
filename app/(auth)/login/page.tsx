'use client'

import { useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { signIn } from '@/lib/auth'
import { resolveNextPath } from '@/lib/login-utils'
import { Loader2, Dumbbell } from 'lucide-react'

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
})

type LoginForm = z.infer<typeof loginSchema>

export default function LoginPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [error, setError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({ resolver: zodResolver(loginSchema) })

  async function onSubmit(data: LoginForm) {
    setError(null)
    try {
      await signIn(data.email, data.password)
      router.push(resolveNextPath(searchParams.get('next')))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed')
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#09090b] px-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="flex flex-col items-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-[#D1FF26] flex items-center justify-center mb-4">
            <Dumbbell className="w-8 h-8 text-black" />
          </div>
          <h1 className="text-3xl font-black italic text-[#f4f4f5] tracking-tight">KINETIC</h1>
          <p className="text-[#71717a] text-sm mt-1">Admin Dashboard</p>
        </div>

        {/* Card */}
        <div className="bg-[#18181b] rounded-2xl p-8 border border-[#27272a]">
          <h2 className="text-xl font-bold text-[#f4f4f5] mb-6">Sign in to your account</h2>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-[#f4f4f5] mb-1.5">
                Email address
              </label>
              <input
                {...register('email')}
                type="email"
                placeholder="owner@gym.com"
                className="w-full px-4 py-2.5 rounded-lg bg-[#27272a] border border-[#3f3f46] text-[#f4f4f5] placeholder-[#52525b] focus:outline-none focus:border-[#D1FF26] focus:ring-1 focus:ring-[#D1FF26] transition"
              />
              {errors.email && (
                <p className="text-red-400 text-xs mt-1">{errors.email.message}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-[#f4f4f5] mb-1.5">Password</label>
              <input
                {...register('password')}
                type="password"
                placeholder="********"
                className="w-full px-4 py-2.5 rounded-lg bg-[#27272a] border border-[#3f3f46] text-[#f4f4f5] placeholder-[#52525b] focus:outline-none focus:border-[#D1FF26] focus:ring-1 focus:ring-[#D1FF26] transition"
              />
              {errors.password && (
                <p className="text-red-400 text-xs mt-1">{errors.password.message}</p>
              )}
            </div>

            {error && (
              <div className="rounded-lg bg-red-950 border border-red-800 p-3">
                <p className="text-red-400 text-sm">{error}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 rounded-lg bg-[#D1FF26] text-black font-bold text-sm hover:bg-[#bcec1f] active:scale-[0.98] transition disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2 mt-2"
            >
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {isSubmitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>
        </div>

        <p className="text-center text-[#71717a] text-xs mt-6">
          Only gym owners and managers can access this dashboard
        </p>
      </div>
    </div>
  )
}
