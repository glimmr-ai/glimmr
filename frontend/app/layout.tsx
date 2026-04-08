import './globals.css'
import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import { Providers } from './providers'
import { Toaster } from 'react-hot-toast'
import Header from '@/components/layout/Header'
import Footer from '@/components/layout/Footer'

const inter = Inter({ subsets: ['latin'] })

const SITE_URL = 'https://glimmrapp.com';
const SITE_TITLE = 'Glimmr — AI Beauty & Style Assistant';
const SITE_DESCRIPTION =
  'Personalized AI for nail art, henna designs, and complete style analysis. Upload a photo, get a look that\'s actually you — across wardrobe, nails, and mehendi.';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  keywords: [
    'AI beauty',
    'AI nail art',
    'AI henna designs',
    'AI mehendi',
    'style analysis',
    'color analysis',
    'AI fashion',
    'personalized beauty',
    'bridal mehendi',
    'nail design generator',
  ],
  authors: [{ name: 'Glimmr' }],
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: SITE_URL,
    siteName: 'Glimmr',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [
      {
        url: '/fireflyvanity.jpg',
        width: 1200,
        height: 630,
        alt: 'Glimmr — AI Beauty & Style Assistant',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: ['/fireflyvanity.jpg'],
  },
  robots: {
    index: true,
    follow: true,
  },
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
          background: 'url(/vanitybg.png) center center / cover fixed',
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