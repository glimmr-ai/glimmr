export const metadata = { title: 'Terms of Service — Glimmr' };

export default function TermsPage() {
  return (
    <div
      className="min-h-screen pt-24 pb-12 px-4 sm:px-6 lg:px-8 bg-cover bg-center bg-fixed"
      style={{ background: 'url(/vanity-bg.png) center center / cover fixed' }}
    >
      <div className="max-w-3xl mx-auto bg-white/90 backdrop-blur-sm rounded-2xl shadow-xl p-8 sm:p-12">
        <h1 className="text-4xl font-bold text-gray-900 mb-2">Terms of Service</h1>
        <p className="text-gray-500 mb-8">Last updated: April 7, 2026</p>

        <div className="space-y-6 text-gray-800 leading-relaxed">
          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">1. Acceptance</h2>
            <p>
              By creating an account or using Glimmr, you agree to these Terms. If you don&rsquo;t
              agree, please don&rsquo;t use the service.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">2. Your account</h2>
            <p>
              You are responsible for keeping your login credentials secure. Don&rsquo;t share
              your account or impersonate other people. You must be at least 13 years old to use
              Glimmr (or 16 where required by local law).
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">3. Your content</h2>
            <p>
              You keep ownership of any photos you upload. By uploading them you grant Glimmr a
              limited, worldwide, royalty-free license to process and store them solely for the
              purpose of providing the service to you (e.g. analyzing your photos and generating
              designs).
            </p>
            <p className="mt-2">
              Don&rsquo;t upload anything you don&rsquo;t have the right to use, anything illegal,
              or images of other people without their permission.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">4. AI-generated content</h2>
            <p>
              Glimmr uses generative AI to produce designs and recommendations. Outputs are
              creative suggestions, not professional, medical, dermatological, or legal advice.
              Use your own judgment, and consult a qualified professional when appropriate.
            </p>
            <p className="mt-2">
              We don&rsquo;t guarantee that any specific design is unique, original, or free of
              third-party rights.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">5. Acceptable use</h2>
            <ul className="list-disc pl-6 space-y-1">
              <li>Don&rsquo;t reverse engineer or scrape the service.</li>
              <li>Don&rsquo;t use Glimmr to generate harmful, deceptive, or illegal content.</li>
              <li>Don&rsquo;t attempt to circumvent rate limits, abuse free credits, or attack the service.</li>
              <li>Don&rsquo;t use Glimmr to harass or violate the rights of other people.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">6. Termination</h2>
            <p>
              You can stop using Glimmr and request deletion of your account at any time. We
              may suspend or terminate accounts that violate these Terms.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">7. Disclaimers</h2>
            <p>
              Glimmr is provided &ldquo;as is&rdquo; without warranties of any kind. To the
              maximum extent permitted by law, we disclaim all implied warranties, including
              merchantability, fitness for a particular purpose, and non-infringement.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">8. Limitation of liability</h2>
            <p>
              To the maximum extent permitted by law, Glimmr is not liable for any indirect,
              incidental, consequential, or punitive damages arising out of your use of the
              service.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">9. Changes</h2>
            <p>
              We may update these Terms from time to time. We&rsquo;ll update the &ldquo;last
              updated&rdquo; date at the top, and material changes will be communicated where
              practical.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">10. Contact</h2>
            <p>
              Questions about these Terms? Email{' '}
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
