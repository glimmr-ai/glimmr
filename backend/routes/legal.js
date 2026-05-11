import express from 'express';

const router = express.Router();

const PRIVACY_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Glimmr Privacy Policy</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; max-width: 720px; margin: 40px auto; padding: 0 20px; color: #222; line-height: 1.6; }
  h1 { font-size: 28px; margin-bottom: 4px; }
  h2 { font-size: 18px; margin-top: 32px; }
  .updated { color: #777; font-size: 14px; margin-bottom: 24px; }
  ul { padding-left: 20px; }
  a { color: #b07b3e; }
</style>
</head>
<body>
<h1>Glimmr Privacy Policy</h1>
<p class="updated">Last updated: May 11, 2026</p>

<p>Glimmr ("we", "our", "us") is an AI-powered style and beauty assistant. This policy explains what data we collect, how we use it, and the choices you have.</p>

<h2>1. Information we collect</h2>
<ul>
  <li><strong>Account information.</strong> When you create an account, we collect your email address and a securely hashed password. Optionally, you may provide profile attributes (such as age range, gender, skin tone, and hair color) so that recommendations are relevant to you.</li>
  <li><strong>Photos you submit.</strong> When you use the analysis features, you choose to upload photos of yourself or your outfits. These photos are stored on our cloud storage so the app can show your history.</li>
  <li><strong>Usage data.</strong> We log basic technical information such as request timestamps, API endpoints accessed, and error reports so we can keep the service running and improve it.</li>
</ul>

<h2>2. How we use your information</h2>
<ul>
  <li>To analyze the photos you submit and generate personalized style, beauty, and outfit recommendations.</li>
  <li>To maintain your account and your analysis history so you can return to past results.</li>
  <li>To monitor service health, debug issues, and prevent abuse.</li>
</ul>

<h2>3. Third-party AI and infrastructure providers</h2>
<p>To deliver our recommendations, photos and prompts may be transmitted to third-party AI providers for processing. These providers act as processors of your data on our behalf and do not use your data for their own advertising. They include:</p>
<ul>
  <li>OpenAI (image and text analysis)</li>
  <li>Anthropic (text reasoning)</li>
  <li>Google AI / Vertex AI (image and text analysis)</li>
  <li>Replicate (image generation, e.g. reference imagery)</li>
  <li>Google Cloud Storage (file storage)</li>
  <li>Railway (application hosting)</li>
</ul>
<p>We do not sell your personal information to third parties.</p>

<h2>4. Camera and photo library access</h2>
<p>Glimmr requests permission to access your camera and photo library so you can submit photos for analysis. We only access photos you explicitly select or capture inside the app. You can revoke these permissions at any time in your device settings.</p>

<h2>5. Data retention and deletion</h2>
<p>Account data and uploaded photos are retained while your account is active so your history remains available to you. You can request deletion of your account and associated photos at any time by emailing us at the address below; we will fulfil verified requests within 30 days, subject to legal retention requirements.</p>

<h2>6. Security</h2>
<p>We use industry-standard practices to protect your data, including TLS in transit, hashed passwords (bcrypt), and access controls on our infrastructure. No system is perfectly secure; please use a unique, strong password.</p>

<h2>7. Children's privacy</h2>
<p>Glimmr is not directed to children under 13, and we do not knowingly collect personal information from children under 13. If you believe a child has provided us with personal information, please contact us and we will delete it.</p>

<h2>8. Your rights</h2>
<p>Depending on where you live, you may have rights to access, correct, delete, or export your personal data, or to object to certain processing. To exercise these rights, contact us at the email below.</p>

<h2>9. Changes to this policy</h2>
<p>We may update this policy as the app evolves. When we do, we will update the "Last updated" date above and, for material changes, provide additional notice within the app.</p>

<h2>10. Contact</h2>
<p>Questions, requests, or feedback: <a href="mailto:FEEDBACK_EMAIL_PLACEHOLDER">FEEDBACK_EMAIL_PLACEHOLDER</a></p>

</body>
</html>`;

router.get('/privacy', (req, res) => {
  const email = process.env.SUPPORT_EMAIL || 'kamtar.swati@gmail.com';
  res.set('Content-Type', 'text/html; charset=utf-8');
  res.send(PRIVACY_HTML.replaceAll('FEEDBACK_EMAIL_PLACEHOLDER', email));
});

export default router;
