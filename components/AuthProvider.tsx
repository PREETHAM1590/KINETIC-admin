'use client'

import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import { onAuthChange, getAdminUser } from '@/lib/auth'
import type { AdminUser } from '@/types'

interface AuthContextValue {
  user: AdminUser | null
  isLoading: boolean
}

const AuthContext = createContext<AuthContextValue>({ user: null, isLoading: true })

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AdminUser | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const unsub = onAuthChange(async (firebaseUser) => {
      if (firebaseUser) {
        const adminUser = await getAdminUser(firebaseUser)
        setUser(adminUser)
      } else {
        setUser(null)
      }
      setIsLoading(false)
    })
    return unsub
  }, [])

  return <AuthContext.Provider value={{ user, isLoading }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}
