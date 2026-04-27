import Link from 'next/link';

export const metadata = { title: 'About Us — Glimmr' };

export default function AboutPage() {
  return (
    <div
      className="min-h-screen pt-24 pb-12 px-4 sm:px-6 lg:px-8 bg-cover bg-center bg-fixed"
      style={{ background: 'url(/vanity-bg.png) center center / cover fixed' }}
    >
      <div className="max-w-3xl mx-auto bg-white/90 backdrop-blur-sm rounded-2xl shadow-xl p-8 sm:p-12">
        <h1 className="text-4xl font-bold text-gray-900 mb-2">About Glimmr</h1>
        <p className="text-gray-600 mb-8">AI-powered beauty and style, personalized to you.</p>

        <div className="prose prose-gray max-w-none space-y-6 text-gray-800">
          <section>
            <h2 className="text-2xl font-semibold text-gray-900">Our mission</h2>
            <p>
              Glimmr exists to make personalized beauty and style accessible to everyone. We
              combine computer vision, generative AI, and a genuine love for craft to help you
              discover looks that actually feel like you — not a feed full of strangers.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900">What you can do here</h2>
            <ul className="list-disc pl-6 space-y-2">
              <li>
                <strong>Style Analysis</strong> — upload a few photos and get a personalized
                breakdown of your color season, style profile, and curated outfits and products.
              </li>
              <li>
                <strong>Nail Design Studio</strong> — generate custom nail art tailored to your
                shape, finish, and vibe, then fine-tune length, style, and per-nail details.
              </li>
              <li>
                <strong>Henna &amp; Mehndi Studio</strong> — create bridal-grade henna designs
                across hands, arms, feet, and legs, with zone-by-zone control and traditional or
                contemporary styles.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900">How it works</h2>
            <p>
              Under the hood Glimmr uses computer vision to analyze your photos, blends multiple
              foundation models for image generation and editing, and pairs the results with
              human-curated taste. Every design you generate is yours — saved to your history so
              you can remix or revisit it any time.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900">Who we&rsquo;re building for</h2>
            <p>
              For anyone who&rsquo;s ever felt that beauty advice on the internet wasn&rsquo;t
              made for them — different skin tones, body types, cultural traditions, occasions, or
              budgets. We&rsquo;re just getting started, and we&rsquo;d love your feedback.
            </p>
            <p className="mt-2">
              Have ideas or run into a bug?{' '}
              <Link href="/contact" className="text-primary-700 hover:text-primary-900 font-medium">
                Get in touch
              </Link>
              .
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
