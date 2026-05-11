export const metadata = { title: 'Contact — Glimmr' };

export default function ContactPage() {
  return (
    <div
      className="min-h-screen pt-24 pb-12 px-4 sm:px-6 lg:px-8 bg-cover bg-center bg-fixed"
      style={{ background: 'url(/vanity-bg.png) center center / cover fixed' }}
    >
      <div className="max-w-2xl mx-auto bg-white/90 backdrop-blur-sm rounded-2xl shadow-xl p-8 sm:p-12">
        <h1 className="text-4xl font-bold text-gray-900 mb-2">Contact us</h1>
        <p className="text-gray-600 mb-8">We&rsquo;d love to hear from you.</p>

        <div className="space-y-6 text-gray-800">
          <p>
            Questions, feedback, bug reports, partnership ideas, or just want to say hi —
            email us and a real human will get back to you.
          </p>

          <div className="bg-gray-50 border border-gray-200 rounded-xl p-6">
            <p className="text-sm text-gray-500 uppercase tracking-wide font-semibold mb-2">
              Email
            </p>
            <a
              href="mailto:glimmr793@gmail.com"
              className="text-2xl font-semibold text-primary-700 hover:text-primary-900"
            >
              glimmr793@gmail.com
            </a>
            <p className="text-sm text-gray-500 mt-3">
              We aim to reply within 1&ndash;2 business days.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-semibold text-gray-900 mb-2">Account &amp; data requests</h2>
            <p>
              For account deletion, data export, or other privacy requests under CCPA/GDPR,
              please email us from the address registered to your account so we can verify your
              identity.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
