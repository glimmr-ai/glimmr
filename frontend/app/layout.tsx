import './globals.css'
import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import { Providers } from './providers'
import { Toaster } from 'react-hot-toast'
import Header from '@/components/layout/Header'
import Footer from '@/components/layout/Footer'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'Glimmr - AI Beauty & Style Assistant',
  description: 'Complete your perfect look with AI-powered beauty and styling recommendations',
  keywords: ['beauty', 'styling', 'AI', 'makeup', 'jewelry', 'fashion', 'nail art', 'henna'],
  authors: [{ name: 'Glimmr Team' }],
  // viewport: 'width=device-width, initial-scale=1',
  // themeColor: '#FF6B6B',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" style={{ background: 'transparent' }}>
      <body
        className={inter.className}
        style={{
          background: 'url(/vanity-bg.png) center center / cover fixed',
          minHeight: '100vh'
        }}
      >
        <Providers>
          <Header />
          <main style={{ minHeight: '100vh', background: 'transparent' }}>{children}</main>
          <Footer />
          <Toaster
            position="top-center"
            toastOptions={{
              duration: 4000,
              style: {
                background: 'rgba(255, 255, 255, 0.95)',
                backdropFilter: 'blur(10px)',
                border: '1px solid rgba(255, 255, 255, 0.2)',
                borderRadius: '16px',
                color: '#334155',
                padding: '16px',
                fontSize: '14px',
                fontWeight: '500',
              },
              success: {
                iconTheme: {
                  primary: '#4ECDC4',
                  secondary: '#fff',
                },
              },
              error: {
                iconTheme: {
                  primary: '#FF6B6B',
                  secondary: '#fff',
                },
              },
            }}
          />
        </Providers>
      </body>
    </html>
  )
}