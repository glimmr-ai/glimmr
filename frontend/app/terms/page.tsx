export const metadata = { title: 'Terms of Service — Glimmr' };

export default function TermsPage() {
  return (
    <div
      className="min-h-screen pt-24 pb-12 px-4 sm:px-6 lg:px-8 bg-cover bg-center bg-fixed"
      style={{ background: 'url(/vanity-bg.png) center center / cover fixed' }}
    >
      <div className="max-w-2xl mx-auto bg-white/90 backdrop-blur-sm rounded-2xl shadow-xl p-8 sm:p-12">
        <h1 className="text-4xl font-bold text-gray-900 mb-2">Terms of Service</h1>
        <p className="text-gray-500 mb-8">Coming soon</p>

        <div className="space-y-5 text-gray-800 leading-relaxed">
          <p>
            Glimmr is an early-stage project, and our formal Terms of Service are still being
            drafted. We&rsquo;ll publish the full version here as soon as it&rsquo;s ready.
          </p>

          <p>
            In the meantime, the spirit of how we&rsquo;d like you to use Glimmr:
          </p>

          <ul className="list-disc pl-6 space-y-2">
            <li>Be kind &mdash; don&rsquo;t use Glimmr to harm or harass other people.</li>
            <li>Only upload photos you have the right to use.</li>
            <li>
              Treat AI-generated designs and recommendations as creative suggestions, not
              professional, medical, or legal advice.
            </li>
            <li>Don&rsquo;t try to abuse, scrape, or attack the service.</li>
          </ul>

          <p>
            Questions? Email us at{' '}
            <a
              href="mailto:glimmr793@gmail.com"
              className="text-primary-700 hover:text-primary-900 font-medium"
            >
              glimmr793@gmail.com
            </a>
            .
          </p>
        </div>
      </div>
    </div>
  );
}
