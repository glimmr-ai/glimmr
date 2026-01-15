"use client";

// This file was updated for the new neutral color scheme

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { getToken } from '@/lib/api';
// Ensure the correct path to the Button component
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';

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

  const handleLogin = () => {
    router.push('/login');
  };

  return (
    <div className="min-h-screen">
      {/* Hero Section */}
      <section className="relative bg-gradient-to-br from-primary-600 via-primary-500 to-primary-700 text-white py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center">
            <h1 className="text-5xl md:text-6xl lg:text-7xl font-bold mb-6 animate-fade-in">
              Discover Your True Style
            </h1>
            <p className="text-xl md:text-2xl mb-8 max-w-3xl mx-auto opacity-90">
              AI-powered fashion analysis that understands your unique look and recommends styles made just for you
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button
                onClick={handleGetStarted}
                className="bg-white text-primary-600 hover:bg-gray-100 px-8 py-4 text-lg font-semibold rounded-xl shadow-lg transform hover:scale-105 transition-all"
              >
                Get Started Free
              </Button>
              <Button
                onClick={() => router.push('/analyze')}
                variant="secondary"
                className="bg-transparent border-2 border-white text-white hover:bg-white hover:text-primary-600 px-8 py-4 text-lg font-semibold rounded-xl"
              >
                See How It Works
              </Button>
            </div>
          </div>
        </div>
        
        {/* Decorative Elements */}
        <div className="absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-white to-transparent"></div>
      </section>

      {/* Features Section with Video */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-white">
        <div className="max-w-7xl mx-auto">
          <h2 className="text-4xl font-bold text-center text-gray-900 mb-4">
            How Glimmr Works
          </h2>
          <p className="text-xl text-gray-600 text-center mb-16 max-w-3xl mx-auto">
            Three simple steps to unlock your perfect style
          </p>

          {/* Video Section */}
          <div className="mb-20">
            <div className="relative w-full max-w-4xl mx-auto rounded-2xl overflow-hidden shadow-2xl bg-gradient-to-br from-primary-100 to-primary-200">
              {/* Video Container */}
              <div className="relative aspect-video">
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
                  <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-primary-100 to-primary-200">
                    <div className="text-center p-8">
                      <div className="text-6xl mb-4">🎬</div>
                      <p className="text-gray-700 font-medium text-lg">Video demo coming soon!</p>
                      <p className="text-sm text-gray-600 mt-2">See how Glimmr transforms your style in seconds</p>
                    </div>
                  </div>
                </video>

                {/* Volume Toggle Button */}
                <button
                  onClick={() => setIsMuted(!isMuted)}
                  className="absolute bottom-4 left-4 bg-black/50 hover:bg-black/70 text-white p-3 rounded-full backdrop-blur-sm transition-all"
                  aria-label={isMuted ? "Unmute video" : "Mute video"}
                >
                  {isMuted ? (
                    // Muted Icon
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2" />
                    </svg>
                  ) : (
                    // Unmuted Icon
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
                  className="absolute bottom-4 right-4 bg-black/50 hover:bg-black/70 text-white p-3 rounded-full backdrop-blur-sm transition-all"
                  aria-label="Play/Pause video"
                >
                  <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M6.3 2.841A1.5 1.5 0 004 4.11V15.89a1.5 1.5 0 002.3 1.269l9.344-5.89a1.5 1.5 0 000-2.538L6.3 2.84z" />
                  </svg>
                </button>
              </div>

              {/* Video Caption */}
              <div className="bg-gradient-to-r from-primary-600 to-primary-500 text-white p-4 text-center">
                <p className="text-sm font-medium">
                  ⚡ Watch how Glimmr analyzes your style in just a few clicks!
                </p>
              </div>
            </div>
          </div>

          {/* Three Steps Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <Card className="text-center p-8 hover:shadow-xl transition-shadow">
              <div className="text-6xl mb-4">📸</div>
              <h3 className="text-2xl font-semibold text-gray-900 mb-3">
                1. Upload Photos
              </h3>
              <p className="text-gray-600">
                Share a few photos of yourself. Our AI analyzes your features, coloring, and current style.
              </p>
            </Card>

            <Card className="text-center p-8 hover:shadow-xl transition-shadow">
              <div className="text-6xl mb-4">✨</div>
              <h3 className="text-2xl font-semibold text-gray-900 mb-3">
                2. Get Analysis
              </h3>
              <p className="text-gray-600">
                Receive detailed insights about your color palette, body type, and style personality.
              </p>
            </Card>

            <Card className="text-center p-8 hover:shadow-xl transition-shadow">
              <div className="text-6xl mb-4">👗</div>
              <h3 className="text-2xl font-semibold text-gray-900 mb-3">
                3. Shop Your Style
              </h3>
              <p className="text-gray-600">
                Browse personalized outfit ideas and product recommendations tailored to you.
              </p>
            </Card>
          </div>
        </div>
      </section>

      {/* Benefits Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-gradient-to-br from-primary-50 to-primary-100">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div>
              <h2 className="text-4xl font-bold text-gray-900 mb-6">
                Why Choose Glimmr?
              </h2>
              <div className="space-y-6">
                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-12 h-12 bg-primary-100 rounded-full flex items-center justify-center text-2xl">
                    🎨
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-gray-900 mb-2">
                      Personalized Color Analysis
                    </h3>
                    <p className="text-gray-600">
                      Discover which colors make you shine and which to avoid based on your unique undertones.
                    </p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-12 h-12 bg-primary-100 rounded-full flex items-center justify-center text-2xl">
                    🤖
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-gray-900 mb-2">
                      AI-Powered Insights
                    </h3>
                    <p className="text-gray-600">
                      Advanced computer vision technology analyzes your style with professional accuracy.
                    </p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-12 h-12 bg-primary-100 rounded-full flex items-center justify-center text-2xl">
                    🛍️
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-gray-900 mb-2">
                      Smart Shopping
                    </h3>
                    <p className="text-gray-600">
                      Get curated product recommendations that match your style and budget perfectly.
                    </p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-12 h-12 bg-primary-100 rounded-full flex items-center justify-center text-2xl">
                    💾
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-gray-900 mb-2">
                      Style History
                    </h3>
                    <p className="text-gray-600">
                      Track your style evolution and revisit past recommendations anytime.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-gradient-to-br from-primary-200 to-primary-300 rounded-3xl p-12 text-center">
              <div className="text-8xl mb-6">✨</div>
              <h3 className="text-3xl font-bold text-gray-900 mb-4">
                Ready to Transform Your Wardrobe?
              </h3>
              <p className="text-lg text-gray-700 mb-8">
                Join thousands of users who have discovered their perfect style
              </p>
              <Button
                onClick={handleGetStarted}
                className="bg-gradient-to-r from-primary-600 to-primary-500 text-white px-8 py-4 text-lg font-semibold rounded-xl hover:from-primary-700 hover:to-primary-400 transform hover:scale-105 transition-all"
              >
                Start Your Style Journey
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-gradient-to-r from-primary-600 to-primary-500 text-white">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-4xl md:text-5xl font-bold mb-6">
            Your Perfect Style Awaits
          </h2>
          <p className="text-xl mb-8 opacity-90">
            Upload your first photos today and discover a whole new you
          </p>
          <Button
            onClick={handleGetStarted}
            className="bg-white text-primary-600 hover:bg-gray-100 px-8 py-4 text-lg font-semibold rounded-xl shadow-lg transform hover:scale-105 transition-all"
          >
            Get Started Now - It's Free!
          </Button>
        </div>
      </section>
    </div>
  );
}