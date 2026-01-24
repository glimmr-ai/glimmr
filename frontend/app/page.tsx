'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { getToken } from '@/lib/api';
// Ensure the correct path to the Button component
import Button from '../components/ui/Button';

export default function HomePage() {
  const router = useRouter();
  const [isAuthenticated, setIsAuthenticated] = useState(false);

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
                    🛍️
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-black mb-2">
                      Smart Shopping
                    </h3>
                    <p className="text-black font-semibold">
                      Get curated product recommendations that match your style and budget perfectly.
                    </p>
                  </div>
                </div>

                <div className="flex gap-4 items-start">
                  <div className="flex-shrink-0 w-12 h-12 bg-[#D4AF37]/30 rounded-full flex items-center justify-center text-2xl">
                    💾
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-black mb-2">
                      Style History
                    </h3>
                    <p className="text-black font-semibold">
                      Track your style evolution and revisit past recommendations anytime.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-2xl p-8 text-center bg-transparent border-3 border-black/20 shadow-xl">
              <div className="text-6xl mb-4">✨</div>
              <h3 className="text-2xl font-bold text-black mb-3">
                Ready to Transform Your Wardrobe?
              </h3>
              <p className="text-base text-black font-semibold mb-6">
                Join thousands of users who have discovered their perfect style.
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
