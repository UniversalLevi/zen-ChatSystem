'use client';

import { Shield, Eye, Lock, Database, UserCheck, Globe, FileText } from 'lucide-react';

export default function PrivacyPolicyPage() {
  return (
    <main className="min-h-screen overflow-hidden relative">
      <div className="gradient-blur gradient-blur-1 opacity-30" />
      <div className="gradient-blur gradient-blur-2 opacity-30" />

      <div className="relative z-10 max-w-4xl mx-auto px-6 py-16">
        {/* Header */}
        <div className="text-center mb-12 animate-fade-in">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-copper-500 to-copper-600 flex items-center justify-center mx-auto mb-6 shadow-glow-copper">
            <Shield className="w-8 h-8 text-charcoal-950" />
          </div>
          <h1 className="text-4xl font-bold text-zinc-100 mb-4">Privacy Policy</h1>
          <p className="text-zinc-400 max-w-2xl mx-auto">
            Your privacy is important to us. This policy explains how we collect, use, and protect your information.
          </p>
        </div>

        <div className="space-y-8 animate-fade-in" style={{ animationDelay: '0.1s' }}>
          {/* Introduction */}
          <section className="surface rounded-2xl p-8 border border-zinc-800/50">
            <h2 className="text-2xl font-semibold text-zinc-100 mb-6">Introduction</h2>
            <div className="space-y-4 text-zinc-300">
              <p>
                Apsox ("we," "our," or "us") is committed to protecting your privacy. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our Service.
              </p>
              <p>
                By using our Service, you agree to the collection and use of information in accordance with this policy. If you do not agree with our policies and practices, please do not use our Service.
              </p>
            </div>
          </section>

          {/* Information We Collect */}
          <section className="surface rounded-2xl p-8 border border-zinc-800/50">
            <div className="flex items-center gap-3 mb-6">
              <Database className="w-6 h-6 text-copper-400" />
              <h2 className="text-2xl font-semibold text-zinc-100">Information We Collect</h2>
            </div>
            <div className="space-y-4 text-zinc-300">
              <div>
                <h3 className="font-semibold text-zinc-100 mb-2">Personal Information</h3>
                <p className="text-zinc-400 mb-2">We may collect information that you provide directly to us, including:</p>
                <ul className="list-disc list-inside space-y-1 text-zinc-400 ml-4">
                  <li>Name, email address, and phone number</li>
                  <li>Account credentials and profile information</li>
                  <li>Payment and billing information</li>
                  <li>Communications with us</li>
                </ul>
              </div>
              <div className="mt-4">
                <h3 className="font-semibold text-zinc-100 mb-2">Usage Information</h3>
                <p className="text-zinc-400 mb-2">We automatically collect certain information when you use our Service:</p>
                <ul className="list-disc list-inside space-y-1 text-zinc-400 ml-4">
                  <li>Device information (IP address, browser type, operating system)</li>
                  <li>Usage data (pages visited, features used, time spent)</li>
                  <li>Cookies and similar tracking technologies</li>
                  <li>Log files and analytics data</li>
                </ul>
              </div>
            </div>
          </section>

          {/* How We Use Information */}
          <section className="surface rounded-2xl p-8 border border-zinc-800/50">
            <div className="flex items-center gap-3 mb-6">
              <Eye className="w-6 h-6 text-copper-400" />
              <h2 className="text-2xl font-semibold text-zinc-100">How We Use Your Information</h2>
            </div>
            <div className="space-y-4 text-zinc-300">
              <p>We use the information we collect to:</p>
              <ul className="list-disc list-inside space-y-2 text-zinc-400 ml-4">
                <li>Provide, maintain, and improve our Service</li>
                <li>Process transactions and send related information</li>
                <li>Send you technical notices and support messages</li>
                <li>Respond to your comments and questions</li>
                <li>Monitor and analyze usage patterns and trends</li>
                <li>Detect, prevent, and address technical issues</li>
                <li>Personalize your experience</li>
                <li>Send you marketing communications (with your consent)</li>
                <li>Comply with legal obligations</li>
              </ul>
            </div>
          </section>

          {/* Information Sharing */}
          <section className="surface rounded-2xl p-8 border border-zinc-800/50">
            <h2 className="text-2xl font-semibold text-zinc-100 mb-6">Information Sharing and Disclosure</h2>
            <div className="space-y-4 text-zinc-300">
              <p>We do not sell your personal information. We may share your information in the following circumstances:</p>
              <div className="space-y-3 mt-4">
                <div className="p-4 rounded-xl bg-zinc-900/50 border border-zinc-800">
                  <h3 className="font-semibold text-zinc-100 mb-2">Service Providers</h3>
                  <p className="text-zinc-400">We may share information with third-party service providers who perform services on our behalf, such as payment processing, data analysis, and hosting.</p>
                </div>
                <div className="p-4 rounded-xl bg-zinc-900/50 border border-zinc-800">
                  <h3 className="font-semibold text-zinc-100 mb-2">Legal Requirements</h3>
                  <p className="text-zinc-400">We may disclose information if required by law or in response to valid requests by public authorities.</p>
                </div>
                <div className="p-4 rounded-xl bg-zinc-900/50 border border-zinc-800">
                  <h3 className="font-semibold text-zinc-100 mb-2">Business Transfers</h3>
                  <p className="text-zinc-400">In the event of a merger, acquisition, or sale, your information may be transferred as part of that transaction.</p>
                </div>
                <div className="p-4 rounded-xl bg-zinc-900/50 border border-zinc-800">
                  <h3 className="font-semibold text-zinc-100 mb-2">With Your Consent</h3>
                  <p className="text-zinc-400">We may share information with your explicit consent or at your direction.</p>
                </div>
              </div>
            </div>
          </section>

          {/* Data Security */}
          <section className="surface rounded-2xl p-8 border border-zinc-800/50">
            <div className="flex items-center gap-3 mb-6">
              <Lock className="w-6 h-6 text-copper-400" />
              <h2 className="text-2xl font-semibold text-zinc-100">Data Security</h2>
            </div>
            <div className="space-y-4 text-zinc-300">
              <p>
                We implement appropriate technical and organizational security measures to protect your personal information against unauthorized access, alteration, disclosure, or destruction.
              </p>
              <p>
                However, no method of transmission over the Internet or electronic storage is 100% secure. While we strive to use commercially acceptable means to protect your information, we cannot guarantee absolute security.
              </p>
              <div className="p-4 rounded-xl bg-zinc-900/50 border border-zinc-800 mt-4">
                <h3 className="font-semibold text-zinc-100 mb-2">Security Measures Include:</h3>
                <ul className="list-disc list-inside space-y-1 text-zinc-400 ml-4">
                  <li>Encryption of data in transit and at rest</li>
                  <li>Regular security assessments and updates</li>
                  <li>Access controls and authentication</li>
                  <li>Secure data centers and infrastructure</li>
                </ul>
              </div>
            </div>
          </section>

          {/* Your Rights */}
          <section className="surface rounded-2xl p-8 border border-zinc-800/50">
            <div className="flex items-center gap-3 mb-6">
              <UserCheck className="w-6 h-6 text-copper-400" />
              <h2 className="text-2xl font-semibold text-zinc-100">Your Privacy Rights</h2>
            </div>
            <div className="space-y-4 text-zinc-300">
              <p>Depending on your location, you may have the following rights regarding your personal information:</p>
              <ul className="list-disc list-inside space-y-2 text-zinc-400 ml-4">
                <li><strong>Access:</strong> Request access to your personal information</li>
                <li><strong>Correction:</strong> Request correction of inaccurate information</li>
                <li><strong>Deletion:</strong> Request deletion of your personal information</li>
                <li><strong>Portability:</strong> Request transfer of your data</li>
                <li><strong>Objection:</strong> Object to processing of your information</li>
                <li><strong>Restriction:</strong> Request restriction of processing</li>
                <li><strong>Withdraw Consent:</strong> Withdraw consent where processing is based on consent</li>
              </ul>
              <p className="mt-4">
                To exercise these rights, please contact us at{' '}
                <a href="mailto:privacy@apsox.com" className="text-copper-400 hover:text-copper-300 transition-colors">
                  privacy@apsox.com
                </a>
              </p>
            </div>
          </section>

          {/* Cookies */}
          <section className="surface rounded-2xl p-8 border border-zinc-800/50">
            <h2 className="text-2xl font-semibold text-zinc-100 mb-6">Cookies and Tracking Technologies</h2>
            <div className="space-y-4 text-zinc-300">
              <p>
                We use cookies and similar tracking technologies to track activity on our Service and hold certain information. Cookies are files with a small amount of data that may include an anonymous unique identifier.
              </p>
              <p>
                You can instruct your browser to refuse all cookies or to indicate when a cookie is being sent. However, if you do not accept cookies, you may not be able to use some portions of our Service.
              </p>
              <div className="p-4 rounded-xl bg-zinc-900/50 border border-zinc-800 mt-4">
                <h3 className="font-semibold text-zinc-100 mb-2">Types of Cookies We Use:</h3>
                <ul className="list-disc list-inside space-y-1 text-zinc-400 ml-4">
                  <li><strong>Essential:</strong> Required for the Service to function</li>
                  <li><strong>Analytics:</strong> Help us understand how visitors use our Service</li>
                  <li><strong>Functional:</strong> Remember your preferences and settings</li>
                  <li><strong>Advertising:</strong> Used to deliver relevant advertisements</li>
                </ul>
              </div>
            </div>
          </section>

          {/* Children's Privacy */}
          <section className="surface rounded-2xl p-8 border border-zinc-800/50">
            <h2 className="text-2xl font-semibold text-zinc-100 mb-6">Children's Privacy</h2>
            <div className="space-y-4 text-zinc-300">
              <p>
                Our Service is not intended for children under the age of 13. We do not knowingly collect personal information from children under 13.
              </p>
              <p>
                If you are a parent or guardian and believe your child has provided us with personal information, please contact us immediately. If we become aware that we have collected personal information from a child under 13, we will take steps to delete such information.
              </p>
            </div>
          </section>

          {/* International Transfers */}
          <section className="surface rounded-2xl p-8 border border-zinc-800/50">
            <div className="flex items-center gap-3 mb-6">
              <Globe className="w-6 h-6 text-copper-400" />
              <h2 className="text-2xl font-semibold text-zinc-100">International Data Transfers</h2>
            </div>
            <div className="space-y-4 text-zinc-300">
              <p>
                Your information may be transferred to and maintained on computers located outside of your state, province, country, or other governmental jurisdiction where data protection laws may differ.
              </p>
              <p>
                By using our Service, you consent to the transfer of your information to facilities located outside your jurisdiction. We will take steps to ensure your data is treated securely and in accordance with this Privacy Policy.
              </p>
            </div>
          </section>

          {/* Changes to Policy */}
          <section className="surface rounded-2xl p-8 border border-zinc-800/50">
            <h2 className="text-2xl font-semibold text-zinc-100 mb-6">Changes to This Privacy Policy</h2>
            <div className="space-y-4 text-zinc-300">
              <p>
                We may update our Privacy Policy from time to time. We will notify you of any changes by posting the new Privacy Policy on this page and updating the "Last updated" date.
              </p>
              <p>
                You are advised to review this Privacy Policy periodically for any changes. Changes to this Privacy Policy are effective when they are posted on this page.
              </p>
            </div>
          </section>

          {/* Contact */}
          <section className="surface rounded-2xl p-8 border border-zinc-800/50">
            <div className="flex items-center gap-3 mb-6">
              <FileText className="w-6 h-6 text-copper-400" />
              <h2 className="text-2xl font-semibold text-zinc-100">Contact Us</h2>
            </div>
            <p className="text-zinc-300 mb-4">
              If you have any questions about this Privacy Policy, please contact us at:
            </p>
            <div className="space-y-2 text-zinc-400">
              <p>
                <strong className="text-zinc-300">Email:</strong>{' '}
                <a href="mailto:privacy@apsox.com" className="text-copper-400 hover:text-copper-300 transition-colors">
                  privacy@apsox.com
                </a>
              </p>
              <p>
                <strong className="text-zinc-300">Address:</strong> 123 Tech Street, San Francisco, CA 94102, United States
              </p>
            </div>
            <p className="text-zinc-400 text-sm mt-6">
              Last updated: {new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}

