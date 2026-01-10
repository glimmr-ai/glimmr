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

      {/* Features Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-white">
        <div className="max-w-7xl mx-auto">
          <h2 className="text-4xl font-bold text-center text-gray-900 mb-4">
            How Glimmr Works
          </h2>
          <p className="text-xl text-gray-600 text-center mb-16 max-w-3xl mx-auto">
            Three simple steps to unlock your perfect style
          </p>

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