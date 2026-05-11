"use client";

// This file was updated for the new neutral color scheme

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { getToken } from '@/lib/api';
// Ensure the correct path to the Button component
import Button from '../components/ui/Button';

export default function HomePage() {
  const router = useRouter();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isMuted, setIsMuted] = useState(true);

  useEffect(() => {
    const token = getToken();
    setIsAuthenticated(!!token);
  }, []);

  const handleGetStarted = () => {
    if (isAuthenticated) {
      router.push('/analyze');
    } else {
      router.push('/register');
    }
  };


  return (
    <div className="min-h-screen bg-cover bg-center bg-fixed relative" style={{
      backgroundImage: 'url(/vanitybg.png)',
      imageRendering: 'crisp-edges',
      background: 'url(/vanitybg.png) center center / cover fixed'
    }}>
      {/* Hero Section */}
      <section className="relative pt-32 pb-20 px-4 sm:px-6 lg:px-8 z-10">
        <div className="max-w-7xl mx-auto">
          <div className="text-center">
            <div className="flex items-center justify-center gap-3 mb-6">
              <span className="text-4xl drop-shadow-lg">✨</span>
              <h2 className="text-4xl font-black bg-gradient-to-r from-rose-600 via-pink-600 to-purple-600 bg-clip-text text-transparent">Glimmr</h2>
              <span className="text-4xl drop-shadow-lg">✨</span>
            </div>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold mb-6 text-black" style={{
              textShadow: '0 2px 6px rgba(0,0,0,0.15)'
            }}>
              Discover Your True Style
            </h1>
            <p className="text-lg md:text-xl font-semibold mb-8 max-w-3xl mx-auto text-black" style={{
              textShadow: '0 1px 3px rgba(0,0,0,0.1)'
            }}>
              AI-powered fashion analysis that understands your unique look and recommends styles made just for you
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button
                onClick={handleGetStarted}
                className="bg-gradient-to-r from-[#D4AF37] to-[#C19B2E] text-[#2C2C2C] hover:from-[#E5C158] hover:to-[#D4AF37] px-8 py-3 text-lg font-semibold rounded-lg shadow-lg"
              >
                Get Started Free
              </Button>
              <Button
                onClick={() => router.push('/analyze')}
                variant="secondary"
                className="bg-transparent border-2 border-[#D4AF37] text-[#2C2C2C] hover:bg-[#D4AF37]/10 px-8 py-3 text-lg font-semibold rounded-lg"
              >
                See How It Works
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* How Glimmr Works Section */}
      <section className="py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl font-bold text-center mb-3">
            <span className="text-black" style={{
              textShadow: '0 2px 4px rgba(0,0,0,0.1)'
            }}>How </span>
            <span className="bg-gradient-to-r from-rose-600 via-pink-600 to-purple-600 bg-clip-text text-transparent font-black">Glimmr</span>
            <span className="text-black" style={{
              textShadow: '0 2px 4px rgba(0,0,0,0.1)'
            }}> Works</span>
          </h2>
          <p className="text-lg text-black font-semibold text-center mb-12 max-w-2xl mx-auto" style={{
            textShadow: '0 1px 3px rgba(0,0,0,0.08)'
          }}>
            Three simple steps to unlock your perfect style
          </p>

          {/* Video Section */}
          <div className="mb-20">
            <div className="relative w-full max-w-4xl mx-auto rounded-2xl overflow-hidden shadow-xl bg-transparent border-3 border-black/20">
              {/* Video Container */}
              <div className="relative aspect-video bg-black/5">
                <video
                  autoPlay
                  loop
                  muted={isMuted}
                  playsInline
                  className="w-full h-full object-cover"
                >
                  <source src="/videos/how-it-works.mp4" type="video/mp4" />
                  <source src="/videos/how-it-works.webm" type="video/webm" />
                  {/* Fallback content if video doesn't load */}
                  <div className="absolute inset-0 flex items-center justify-center bg-white/80 backdrop-blur-sm">
                    <div className="text-center p-8">
                      <div className="text-6xl mb-4">🎬</div>
                      <p className="text-black font-bold text-lg" style={{ textShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>Video demo coming soon!</p>
                      <p className="text-sm text-black font-semibold mt-2">See how Glimmr transforms your style in seconds</p>
                    </div>
                  </div>
                </video>

                {/* Volume Toggle Button */}
                <button
                  onClick={() => setIsMuted(!isMuted)}
                  className="absolute bottom-4 left-4 bg-[#D4AF37]/90 hover:bg-[#D4AF37] text-[#2C2C2C] p-3 rounded-full backdrop-blur-sm transition-all shadow-lg"
                  aria-label={isMuted ? "Unmute video" : "Mute video"}
                >
                  {isMuted ? (
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2" />
                    </svg>
                  ) : (
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                    </svg>
                  )}
                </button>

                {/* Play/Pause Button */}
                <button
                  onClick={(e) => {
                    const video = e.currentTarget.parentElement?.querySelector('video');
                    if (video) {
                      if (video.paused) {
                        video.play();
                      } else {
                        video.pause();
                      }
                    }
                  }}
                  className="absolute bottom-4 right-4 bg-[#D4AF37]/90 hover:bg-[#D4AF37] text-[#2C2C2C] p-3 rounded-full backdrop-blur-sm transition-all shadow-lg"
                  aria-label="Play/Pause video"
                >
                  <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M6.3 2.841A1.5 1.5 0 004 4.11V15.89a1.5 1.5 0 002.3 1.269l9.344-5.89a1.5 1.5 0 000-2.538L6.3 2.84z" />
                  </svg>
                </button>
              </div>

              {/* Video Caption */}
              <div className="bg-gradient-to-r from-[#D4AF37] to-[#C19B2E] text-[#2C2C2C] p-4 text-center">
                <p className="text-sm font-bold">
                  ⚡ Watch how Glimmr analyzes your style in just a few clicks!
                </p>
              </div>
            </div>
          </div>

          {/* Three Steps Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Card 1: Upload Photos */}
            <div className="rounded-2xl p-7 text-center bg-transparent border-3 border-black/20 shadow-xl">
              <div className="text-6xl mb-4">📸</div>
              <h3 className="text-xl font-bold text-black mb-3">
                1. Upload Photos
              </h3>
              <p className="text-base text-black font-semibold">
                Share a few photos of yourself. Our AI analyzes your features, coloring, and current style.
              </p>
            </div>

            {/* Card 2: Get Analysis */}
            <div className="rounded-2xl p-7 text-center bg-transparent border-3 border-black/20 shadow-xl">
              <div className="text-6xl mb-4">✨</div>
              <h3 className="text-xl font-bold text-black mb-3">
                2. Get Analysis
              </h3>
              <p className="text-base text-black font-semibold">
                Receive detailed insights about your color palette, body type, and style personality.
              </p>
            </div>

            {/* Card 3: Shop Your Style */}
            <div className="rounded-2xl p-7 text-center bg-transparent border-3 border-black/20 shadow-xl">
              <div className="text-6xl mb-4">👗</div>
              <h3 className="text-xl font-bold text-black mb-3">
                3. Shop Your Style
              </h3>
              <p className="text-base text-black font-semibold">
                Browse personalized outfit ideas and product recommendations tailored to you.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Nail Inspirations CTA Section */}
      <section className="py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto">
          <div className="rounded-2xl p-8 text-center bg-transparent border-3 border-black/20 shadow-xl">
            <div className="text-6xl mb-4">💅</div>
            <h2 className="text-3xl font-bold text-black mb-3">
              Discover Your Perfect Nail Design
            </h2>
            <p className="text-lg text-black font-semibold mb-6 max-w-2xl mx-auto">
              Tell us about your outfit, event, or vibe - we'll design stunning nails just for you.
              Get personalized designs, product recommendations, and find nail salons nearby.
            </p>
            <Button
              onClick={() => {
                if (isAuthenticated) {
                  router.push('/nails');
                } else {
                  router.push('/register');
                }
              }}
              className="bg-gradient-to-r from-[#D4AF37] to-[#C19B2E] text-[#2C2C2C] px-8 py-4 text-lg font-semibold rounded-lg hover:from-[#E5C158] hover:to-[#D4AF37] transform hover:scale-105 transition-all shadow-lg"
            >
              Design My Nails
            </Button>
          </div>
        </div>
      </section>

      {/* Henna Inspirations CTA Section */}
      <section className="py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto">
          <div className="rounded-2xl p-8 text-center bg-transparent border-3 border-black/20 shadow-xl">
            <div className="text-6xl mb-4">🎨</div>
            <h2 className="text-3xl font-bold text-black mb-3">
              Discover Your Perfect Henna Design
            </h2>
            <p className="text-lg text-black font-semibold mb-6 max-w-2xl mx-auto">
              Tell us about your event, cultural style, or preferences - we'll design stunning henna just for you.
              Get personalized mehndi designs, product recommendations, and find henna artists nearby.
            </p>
            <Button
              onClick={() => {
                if (isAuthenticated) {
                  router.push('/henna');
                } else {
                  router.push('/register');
                }
              }}
              className="bg-gradient-to-r from-[#D4AF37] to-[#C19B2E] text-[#2C2C2C] px-8 py-4 text-lg font-semibold rounded-lg hover:from-[#E5C158] hover:to-[#D4AF37] transform hover:scale-105 transition-all shadow-lg"
            >
              Design My Henna
            </Button>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
            <div className="rounded-2xl p-8 bg-transparent border-3 border-black/20 shadow-xl">
              <h2 className="text-3xl font-bold mb-8">
                <span className="text-black">Why Choose </span>
                <span className="bg-gradient-to-r from-rose-600 via-pink-600 to-purple-600 bg-clip-text text-transparent font-black">Glimmr</span>
                <span className="text-black">?</span>
              </h2>

              <div className="space-y-6">
                <div className="flex gap-4 items-start">
                  <div className="flex-shrink-0 w-12 h-12 bg-[#D4AF37]/30 rounded-full flex items-center justify-center text-2xl">
                    🎨
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-black mb-2">
                      Personalized Color Analysis
                    </h3>
                    <p className="text-black font-semibold">
                      Discover which colors make you shine and which to avoid based on your unique undertones.
                    </p>
                  </div>
                </div>

                <div className="flex gap-4 items-start">
                  <div className="flex-shrink-0 w-12 h-12 bg-[#D4AF37]/30 rounded-full flex items-center justify-center text-2xl">
                    🤖
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-black mb-2">
                      AI-Powered Insights
                    </h3>
                    <p className="text-black font-semibold">
                      Advanced computer vision technology analyzes your style with professional accuracy.
                    </p>
                  </div>
                </div>

                <div className="flex gap-4 items-start">
                  <div className="flex-shrink-0 w-12 h-12 bg-[#D4AF37]/30 rounded-full flex items-center justify-center text-2xl">
                    💅
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-black mb-2">
                      Nail Design Studio
                    </h3>
                    <p className="text-black font-semibold">
                      Generate custom nail art tailored to your shape, finish, and vibe — then fine-tune length, style, and per-nail details in the Design Studio.
                    </p>
                  </div>
                </div>

                <div className="flex gap-4 items-start">
                  <div className="flex-shrink-0 w-12 h-12 bg-[#D4AF37]/30 rounded-full flex items-center justify-center text-2xl">
                    🪷
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-black mb-2">
                      Henna &amp; Mehndi Studio
                    </h3>
                    <p className="text-black font-semibold">
                      Create bridal-grade henna designs across hands, arms, feet, and legs — control density, style, and zone-by-zone patterns from minimal to full bridal coverage.
                    </p>
                  </div>
                </div>

                <div className="flex gap-4 items-start">
                  <div className="flex-shrink-0 w-12 h-12 bg-[#D4AF37]/30 rounded-full flex items-center justify-center text-2xl">
                    🛍️
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-black mb-2">
                      Smart Shopping &amp; Salon Finder
                    </h3>
                    <p className="text-black font-semibold">
                      Curated product recommendations for outfits, nails, and henna — plus nearby salons and artists who can bring your design to life.
                    </p>
                  </div>
                </div>

                <div className="flex gap-4 items-start">
                  <div className="flex-shrink-0 w-12 h-12 bg-[#D4AF37]/30 rounded-full flex items-center justify-center text-2xl">
                    💾
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-black mb-2">
                      Beauty History
                    </h3>
                    <p className="text-black font-semibold">
                      Track every look — outfits, nails, and henna designs — and revisit or remix them anytime.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-2xl p-8 text-center bg-transparent border-3 border-black/20 shadow-xl">
              <div className="text-6xl mb-4">✨</div>
              <h3 className="text-2xl font-bold text-black mb-3">
                Ready to Transform Your Look?
              </h3>
              <p className="text-base text-black font-semibold mb-6">
                Join thousands of users discovering their perfect style — from wardrobe to nails to henna.
              </p>
              <Button
                onClick={handleGetStarted}
                className="bg-gradient-to-r from-[#D4AF37] to-[#C19B2E] text-[#2C2C2C] px-8 py-4 text-lg font-semibold rounded-lg hover:from-[#E5C158] hover:to-[#D4AF37] transform hover:scale-105 transition-all shadow-lg"
              >
                Start Your Style Journey
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto text-center bg-transparent border-3 border-black/20 shadow-xl rounded-2xl p-8">
          <h2 className="text-3xl md:text-4xl font-bold mb-4 text-black">
            Your Perfect Style Awaits
          </h2>
          <p className="text-lg mb-6 text-black font-semibold">
            Upload your first photos today and discover a whole new you
          </p>
          <Button
            onClick={handleGetStarted}
            className="bg-gradient-to-r from-[#D4AF37] to-[#C19B2E] text-[#2C2C2C] hover:from-[#E5C158] hover:to-[#D4AF37] px-8 py-4 text-lg font-semibold rounded-lg shadow-lg transform hover:scale-105 transition-all"
          >
            Get Started Now - It's Free!
          </Button>
        </div>
      </section>
    </div>
  );
}
