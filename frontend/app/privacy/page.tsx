export const metadata = { title: 'Privacy Policy — Glimmr' };

export default function PrivacyPage() {
  return (
    <div
      className="min-h-screen pt-24 pb-12 px-4 sm:px-6 lg:px-8 bg-cover bg-center bg-fixed"
      style={{ background: 'url(/vanity-bg.png) center center / cover fixed' }}
    >
      <div className="max-w-2xl mx-auto bg-white/90 backdrop-blur-sm rounded-2xl shadow-xl p-8 sm:p-12">
        <h1 className="text-4xl font-bold text-gray-900 mb-2">Privacy Policy</h1>
        <p className="text-gray-500 mb-8">Coming soon</p>

        <div className="space-y-5 text-gray-800 leading-relaxed">
          <p>
            Glimmr is an early-stage project, and our formal Privacy Policy is still being
            drafted. We&rsquo;ll publish the full version here as soon as it&rsquo;s ready.
          </p>

          <p>
            In the meantime, here&rsquo;s our intent in plain English:
          </p>

          <ul className="list-disc pl-6 space-y-2">
            <li>We only collect what we need to make Glimmr work for you.</li>
            <li>We don&rsquo;t sell your data to anyone.</li>
            <li>Your photos and generated designs belong to you.</li>
            <li>You can ask us to delete your account and data at any time.</li>
          </ul>

          <p>
            For any privacy questions or to request deletion of your data, email us at{' '}
            <a
              href="mailto:glimmr793@gmail.com"
              className="text-primary-700 hover:text-primary-900 font-medium"
            >
              glimmr793@gmail.com
            </a>
            {' '}from the address you registered with, and we&rsquo;ll take care of it.
          </p>
        </div>
      </div>
    </div>
  );
}
