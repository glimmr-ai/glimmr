export const metadata = { title: 'Cookie Policy — Glimmr' };

export default function CookiesPage() {
  return (
    <div
      className="min-h-screen pt-24 pb-12 px-4 sm:px-6 lg:px-8 bg-cover bg-center bg-fixed"
      style={{ background: 'url(/vanity-bg.png) center center / cover fixed' }}
    >
      <div className="max-w-3xl mx-auto bg-white/90 backdrop-blur-sm rounded-2xl shadow-xl p-8 sm:p-12">
        <h1 className="text-4xl font-bold text-gray-900 mb-2">Cookie Policy</h1>
        <p className="text-gray-500 mb-8">Last updated: April 7, 2026</p>

        <div className="space-y-6 text-gray-800 leading-relaxed">
          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">What we store on your device</h2>
            <p>
              Glimmr keeps things minimal. We don&rsquo;t use third-party advertising or
              cross-site tracking cookies. Here&rsquo;s what we actually store:
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">1. Authentication token</h2>
            <p>
              When you log in, we store a JSON Web Token in your browser&rsquo;s
              <code className="px-1 py-0.5 mx-1 bg-gray-100 rounded text-sm">localStorage</code>
              so you stay signed in across page reloads. It&rsquo;s removed when you log out.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">2. Profile cache</h2>
            <p>
              A cached copy of your profile is also kept in
              <code className="px-1 py-0.5 mx-1 bg-gray-100 rounded text-sm">localStorage</code>
              so the header and dropdown can render instantly. It&rsquo;s refreshed from the
              server on each navigation and removed when you log out.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">3. Essential session data</h2>
            <p>
              Some browsers and our hosting providers may set basic cookies required for the site
              to function (e.g. load balancing, security). These are first-party and strictly
              necessary.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">Managing storage</h2>
            <p>
              You can clear Glimmr&rsquo;s
              <code className="px-1 py-0.5 mx-1 bg-gray-100 rounded text-sm">localStorage</code>
              at any time from your browser settings. Doing so will sign you out and forget any
              cached profile data.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">Questions?</h2>
            <p>
              Reach out at{' '}
              <a href="mailto:glimmr793@gmail.com" className="text-primary-700 hover:text-primary-900">
                glimmr793@gmail.com
              </a>
              .
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
