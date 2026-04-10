'use client'

import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import { subscribeToGymBranding } from '@/lib/firestore'
import type { GymBranding } from '@/types'

const DEFAULT_BRANDING: GymBranding = {
  gymName: 'KINETIC',
  logoUrl: '',
  primaryColor: '#D1FF26',
  tagline: 'Train Different',
}

interface BrandingContextValue {
  branding: GymBranding
  isLoading: boolean
}

const BrandingContext = createContext<BrandingContextValue>({
  branding: DEFAULT_BRANDING,
  isLoading: true,
})

interface BrandingProviderProps {
  gymId: string
  children: ReactNode
}

export function BrandingProvider({ gymId, children }: BrandingProviderProps) {
  const [branding, setBranding] = useState<GymBranding>(DEFAULT_BRANDING)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const unsub = subscribeToGymBranding(gymId, (data) => {
      if (data) setBranding(data)
      setIsLoading(false)
    })
    return unsub
  }, [gymId])

  // Apply brand color as CSS variable
  useEffect(() => {
    document.documentElement.style.setProperty('--brand-color', branding.primaryColor)
  }, [branding.primaryColor])

  return (
    <BrandingContext.Provider value={{ branding, isLoading }}>
      {children}
    </BrandingContext.Provider>
  )
}

export function useBranding() {
  return useContext(BrandingContext)
}
