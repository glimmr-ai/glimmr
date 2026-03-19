import Link from "next/link";

export default function Home() {
  return (
    <div className="min-h-screen">
      {/* Hero Section - Editorial Asymmetric Layout */}
      <section className="px-6 sm:px-8 lg:px-12 py-20 sm:py-32">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-20 items-center">
            {/* Left Column - Large Typography */}
            <div className="lg:col-span-7">
              <h1 className="font-serif text-6xl sm:text-7xl lg:text-8xl font-bold text-neutral-900 leading-[0.95] tracking-tight mb-6">
                Your style,
                <br />
                <span className="text-primary-500">elevated</span>
              </h1>
              <p className="text-lg sm:text-xl text-neutral-600 leading-relaxed max-w-xl mb-10">
                AI-powered beauty and style recommendations tailored to you.
                Discover the perfect jewelry, makeup, hair, and more.
              </p>
              <div className="flex flex-col sm:flex-row gap-4">
                <Link
                  href="/register"
                  className="px-8 py-3.5 bg-primary-500 text-white hover:bg-primary-600 font-medium text-base tracking-wide border border-primary-500 transition-colors text-center"
                >
                  Get Started
                </Link>
                <Link
                  href="/login"
                  className="px-8 py-3.5 border border-neutral-300 text-neutral-700 hover:border-neutral-400 hover:bg-neutral-50 font-medium text-base tracking-wide transition-colors text-center"
                >
                  Sign In
                </Link>
              </div>
            </div>

            {/* Right Column - Accent Block */}
            <div className="lg:col-span-5 relative">
              <div className="aspect-[3/4] bg-gradient-to-br from-primary-100 via-secondary-50 to-sage-100 border border-neutral-200 flex items-center justify-center">
                <span className="text-8xl">✨</span>
              </div>
              {/* Small Accent Card */}
              <div className="absolute -bottom-8 -left-8 bg-white border border-neutral-200 p-6 max-w-xs hidden sm:block">
                <p className="font-serif text-lg font-semibold text-neutral-900 mb-1">
                  Personalized for you
                </p>
                <p className="text-sm text-neutral-600 leading-relaxed">
                  Upload your photo and get instant style recommendations.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section - Minimal Grid */}
      <section className="px-6 sm:px-8 lg:px-12 py-16 border-t border-neutral-200">
        <div className="max-w-3xl mx-auto bg-white/80 backdrop-blur-sm px-6 py-8 border border-neutral-200">
          <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-neutral-900 mb-10 tracking-tight">
            How it works
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
            <div className="border-t-2 border-primary-300 pt-4">
              <div className="text-xs font-medium text-primary-600 tracking-widest uppercase mb-2">
                Step 01
              </div>
              <h3 className="font-serif text-xl font-semibold text-neutral-900 mb-2 tracking-tight">
                Upload your photo
              </h3>
              <p className="text-sm text-neutral-600 leading-relaxed">
                Share a photo of your outfit and let our AI analyze your style.
              </p>
            </div>
            <div className="border-t-2 border-secondary-300 pt-4">
              <div className="text-xs font-medium text-secondary-600 tracking-widest uppercase mb-2">
                Step 02
              </div>
              <h3 className="font-serif text-xl font-semibold text-neutral-900 mb-2 tracking-tight">
                Get recommendations
              </h3>
              <p className="text-sm text-neutral-600 leading-relaxed">
                Receive personalized suggestions for jewelry, makeup, hair, and more.
              </p>
            </div>
            <div className="border-t-2 border-sage-300 pt-4">
              <div className="text-xs font-medium text-sage-600 tracking-widest uppercase mb-2">
                Step 03
              </div>
              <h3 className="font-serif text-xl font-semibold text-neutral-900 mb-2 tracking-tight">
                Elevate your look
              </h3>
              <p className="text-sm text-neutral-600 leading-relaxed">
                Shop curated products or save looks to build your style collection.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="px-6 sm:px-8 lg:px-12 py-20 border-t border-neutral-200">
        <div className="max-w-3xl mx-auto text-center bg-gradient-to-br from-primary-50/80 via-white/80 to-sage-50/80 backdrop-blur-sm px-6 py-8 border border-neutral-200">
          <h2 className="font-serif text-3xl sm:text-4xl font-bold text-neutral-900 mb-4 tracking-tight">
            Ready to discover your style?
          </h2>
          <p className="text-base text-neutral-600 mb-6 leading-relaxed">
            Join thousands who have transformed their style with Glimmr.
          </p>
          <Link
            href="/register"
            className="inline-block px-8 py-3 bg-primary-500 text-white hover:bg-primary-600 font-medium text-base tracking-wide border border-primary-500 transition-colors"
          >
            Start Free Today
          </Link>
        </div>
      </section>
    </div>
  );
}
