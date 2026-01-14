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
    <div className="min-h-screen">
      {/* Hero Section */}
      <section className="relative text-white py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center">
            <div className="flex items-center justify-center gap-2 mb-6">
              <span className="text-3xl">✨</span>
              <h2 className="text-2xl font-bold bg-gradient-to-r from-pink-700 to-pink-600 bg-clip-text text-transparent">Glimmr</h2>
            </div>
            <h1 className="text-5xl md:text-6xl lg:text-7xl font-bold mb-6">
              Discover Your True Style
            </h1>
            <p className="text-xl md:text-2xl font-semibold mb-8 max-w-3xl mx-auto">
              AI-powered fashion analysis that understands your unique look and recommends styles made just for you
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button
                onClick={handleGetStarted}
                className="bg-pink-200 text-gray-900 hover:bg-pink-300 px-8 py-3 text-lg font-semibold rounded-lg"
              >
                Get Started Free
              </Button>
              <Button
                onClick={() => router.push('/analyze')}
                variant="secondary"
                className="bg-transparent border-2 border-white text-white hover:bg-white/10 px-8 py-3 text-lg font-semibold rounded-lg"
              >
                See How It Works
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* How Glimmr Works Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <h2 className="text-4xl font-bold text-center text-gray-900 mb-4">
            How Glimmr Works
          </h2>
          <p className="text-xl text-gray-800 font-bold text-center mb-16 max-w-3xl mx-auto">
            Three simple steps to unlock your perfect style
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Card 1: Upload Photos */}
            <div className="bg-white/80 rounded-3xl p-8 border border-pink-200 text-center">
              <div className="text-6xl mb-4">📸</div>
              <h3 className="text-2xl font-semibold text-gray-900 mb-3">
                1. Upload Photos
              </h3>
              <p className="text-gray-800">
                Share a few photos of yourself. Our AI analyzes your features, coloring, and current style.
              </p>
            </div>

            {/* Card 2: Get Analysis */}
            <div className="bg-white/80 rounded-3xl p-8 border border-pink-200 text-center">
              <div className="text-6xl mb-4">✨</div>
              <h3 className="text-2xl font-semibold text-gray-900 mb-3">
                2. Get Analysis
              </h3>
              <p className="text-gray-800">
                Receive detailed insights about your color palette, body type, and style personality.
              </p>
            </div>

            {/* Card 3: Shop Your Style */}
            <div className="bg-white/80 rounded-3xl p-8 border border-pink-200 text-center">
              <div className="text-6xl mb-4">👗</div>
              <h3 className="text-2xl font-semibold text-gray-900 mb-3">
                3. Shop Your Style
              </h3>
              <p className="text-gray-800">
                Browse personalized outfit ideas and product recommendations tailored to you.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Nail Inspirations CTA Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-gradient-to-r from-pink-100 to-purple-100">
        <div className="max-w-7xl mx-auto">
          <div className="bg-white/80 rounded-3xl p-12 border border-pink-200 text-center">
            <div className="text-8xl mb-6">💅</div>
            <h2 className="text-4xl font-bold text-gray-900 mb-4">
              Discover Your Perfect Nail Design
            </h2>
            <p className="text-xl text-gray-800 mb-8 max-w-2xl mx-auto">
              Tell us about your outfit, event, or vibe - we'll design stunning nails just for you.
              Get personalized designs, product recommendations, and find nail salons nearby.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button
                onClick={() => {
                  if (isAuthenticated) {
                    router.push('/nails');
                  } else {
                    router.push('/register');
                  }
                }}
                className="bg-gradient-to-r from-pink-500 to-purple-500 text-white px-8 py-4 text-lg font-semibold rounded-lg hover:from-pink-600 hover:to-purple-600 transform hover:scale-105 transition-all shadow-lg"
              >
                Design My Nails
              </Button>
              <Button
                onClick={() => router.push('/nails')}
                variant="secondary"
                className="bg-transparent border-2 border-pink-500 text-pink-600 px-8 py-4 text-lg font-semibold rounded-lg hover:bg-pink-50 transition-all"
              >
                Learn More
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-start">
            <div className="bg-white/80 rounded-3xl p-12 border border-pink-200">
              <h2 className="text-4xl font-bold text-gray-900 mb-12">
                Why Choose Glimmr?
              </h2>

              <div className="space-y-6">
                <div className="flex gap-4 items-start">
                  <div className="flex-shrink-0 w-12 h-12 bg-pink-200 rounded-full flex items-center justify-center text-2xl">
                    🎨
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-gray-900 mb-2">
                      Personalized Color Analysis
                    </h3>
                    <p className="text-gray-800">
                      Discover which colors make you shine and which to avoid based on your unique undertones.
                    </p>
                  </div>
                </div>

                <div className="flex gap-4 items-start">
                  <div className="flex-shrink-0 w-12 h-12 bg-pink-200 rounded-full flex items-center justify-center text-2xl">
                    🤖
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-gray-900 mb-2">
                      AI-Powered Insights
                    </h3>
                    <p className="text-gray-800">
                      Advanced computer vision technology analyzes your style with professional accuracy.
                    </p>
                  </div>
                </div>

                <div className="flex gap-4 items-start">
                  <div className="flex-shrink-0 w-12 h-12 bg-pink-200 rounded-full flex items-center justify-center text-2xl">
                    🛍️
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-gray-900 mb-2">
                      Smart Shopping
                    </h3>
                    <p className="text-gray-800">
                      Get curated product recommendations that match your style and budget perfectly.
                    </p>
                  </div>
                </div>

                <div className="flex gap-4 items-start">
                  <div className="flex-shrink-0 w-12 h-12 bg-pink-200 rounded-full flex items-center justify-center text-2xl">
                    💾
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-gray-900 mb-2">
                      Style History
                    </h3>
                    <p className="text-gray-800">
                      Track your style evolution and revisit past recommendations anytime.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white/80 rounded-3xl p-12 text-center border border-pink-200">
              <div className="text-8xl mb-6">✨</div>
              <h3 className="text-3xl font-bold text-gray-900 mb-4">
                Ready to Transform Your Wardrobe?
              </h3>
              <p className="text-lg text-gray-800 mb-8">
                Join thousands of users who have discovered their perfect style.
              </p>
              <Button
                onClick={handleGetStarted}
                className="bg-pink-400 text-white px-8 py-4 text-lg font-semibold rounded-lg hover:bg-pink-500 transform hover:scale-105 transition-all"
              >
                Start Your Style Journey
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-4xl md:text-5xl font-bold mb-6 text-gray-900">
            Your Perfect Style Awaits
          </h2>
          <p className="text-xl mb-8 text-gray-800 font-bold">
            Upload your first photos today and discover a whole new you
          </p>
          <Button
            onClick={handleGetStarted}
            className="bg-pink-200 text-gray-900 hover:bg-pink-300 px-8 py-4 text-lg font-semibold rounded-lg shadow-lg transform hover:scale-105 transition-all"
          >
            Get Started Now - It's Free!
          </Button>
        </div>
      </section>
    </div>
  );
}
