import React from "react"
import type { Metadata, Viewport } from 'next'
import { Inter, Plus_Jakarta_Sans } from 'next/font/google'

import './globals.css'
import { AuthProvider } from '@/lib/auth-context'
import { PreferencesProvider } from '@/lib/preferences-context'
import { BrandingProvider } from '@/lib/branding-context'
import { SiteDataProvider } from '@/lib/site-data-context'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' })
const plusJakarta = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-heading', weight: ['500', '600', '700'] })

export const metadata: Metadata = {
  title: 'GreenThumb - Plant Garden Portal',
  description: 'Track and manage your garden plants with GreenThumb. Monitor watering schedules, plant health, and more.',
}

export const viewport: Viewport = {
  themeColor: '#9CA089',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body className={`${inter.variable} ${plusJakarta.variable} font-sans antialiased bg-background text-foreground min-h-screen`}>
        <AuthProvider>
        <BrandingProvider>
        <SiteDataProvider>
        <PreferencesProvider>{children}</PreferencesProvider>
        </SiteDataProvider>
        </BrandingProvider>
      </AuthProvider>
      </body>
    </html>
  )
}
