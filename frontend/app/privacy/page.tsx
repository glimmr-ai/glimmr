export const metadata = { title: 'Privacy Policy — Glimmr' };

export default function PrivacyPage() {
  return (
    <div
      className="min-h-screen pt-24 pb-12 px-4 sm:px-6 lg:px-8 bg-cover bg-center bg-fixed"
      style={{ background: 'url(/vanity-bg.png) center center / cover fixed' }}
    >
      <div className="max-w-3xl mx-auto bg-white/90 backdrop-blur-sm rounded-2xl shadow-xl p-8 sm:p-12">
        <h1 className="text-4xl font-bold text-gray-900 mb-2">Privacy Policy</h1>
        <p className="text-gray-500 mb-8">Last updated: April 7, 2026</p>

        <div className="space-y-6 text-gray-800 leading-relaxed">
          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">1. Introduction</h2>
            <p>
              Glimmr (&ldquo;we&rdquo;, &ldquo;our&rdquo;, &ldquo;us&rdquo;) provides AI-powered
              beauty and style tools. This policy explains what we collect, how we use it, who we
              share it with, and the rights you have over your data.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">2. Information we collect</h2>
            <ul className="list-disc pl-6 space-y-1">
              <li><strong>Account info</strong>: name, email, and a hashed password.</li>
              <li><strong>Photos you upload</strong>: used as input for our AI analysis and design generation.</li>
              <li><strong>Generated designs</strong>: nail and henna designs you create are saved to your history so you can revisit them.</li>
              <li><strong>Preferences</strong>: style preferences, favorite colors, price range, and similar choices you set.</li>
              <li><strong>Usage data</strong>: basic logs (timestamps, errors) needed to keep the service running.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">3. How we use your information</h2>
            <ul className="list-disc pl-6 space-y-1">
              <li>To analyze your photos and generate personalized recommendations and designs.</li>
              <li>To save your history and preferences so the experience improves over time.</li>
              <li>To respond to your support requests and account/data inquiries.</li>
              <li>To detect, prevent, and address abuse or technical issues.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">4. Third-party processors</h2>
            <p>
              To deliver the service, we send relevant data to a small set of vetted providers:
            </p>
            <ul className="list-disc pl-6 space-y-1 mt-2">
              <li>Google Cloud (Vertex AI / Gemini) &mdash; image analysis and image generation</li>
              <li>OpenAI &mdash; text generation for descriptions and recommendations</li>
              <li>Replicate &mdash; additional image generation models</li>
              <li>MongoDB Atlas &mdash; database hosting</li>
              <li>Google Cloud Storage &mdash; storage for generated images</li>
              <li>Railway &mdash; application hosting</li>
            </ul>
            <p className="mt-2">
              Each processor is used only to fulfill the feature you requested. We do not sell
              your personal data.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">5. Data retention</h2>
            <p>
              We retain your account data and history until you request deletion. You can request
              deletion at any time by emailing us from your registered address.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">6. Your rights</h2>
            <p>
              Depending on where you live (CCPA, GDPR, or similar), you may have the right to
              access, correct, export, or delete your personal data, and to object to certain
              processing. To exercise any of these rights, contact us at{' '}
              <a href="mailto:support@glimmr.com" className="text-primary-700 hover:text-primary-900">
                support@glimmr.com
              </a>
              .
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">7. Children</h2>
            <p>
              Glimmr is not directed to children under 13 (or under 16 in jurisdictions where
              that age applies). We do not knowingly collect data from children.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">8. Changes</h2>
            <p>
              We may update this policy from time to time. Material changes will be reflected by
              updating the &ldquo;last updated&rdquo; date at the top.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">9. Contact</h2>
            <p>
              Questions? Email{' '}
              <a href="mailto:support@glimmr.com" className="text-primary-700 hover:text-primary-900">
                support@glimmr.com
              </a>
              .
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
