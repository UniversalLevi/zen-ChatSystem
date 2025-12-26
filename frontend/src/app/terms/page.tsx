'use client';

import { FileText, Scale, Shield, AlertTriangle } from 'lucide-react';

export default function TermsPage() {
  return (
    <main className="min-h-screen overflow-hidden relative">
      <div className="gradient-blur gradient-blur-1 opacity-30" />
      <div className="gradient-blur gradient-blur-2 opacity-30" />

      <div className="relative z-10 max-w-4xl mx-auto px-6 py-16">
        {/* Header */}
        <div className="text-center mb-12 animate-fade-in">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-copper-500 to-copper-600 flex items-center justify-center mx-auto mb-6 shadow-glow-copper">
            <FileText className="w-8 h-8 text-charcoal-950" />
          </div>
          <h1 className="text-4xl font-bold text-zinc-100 mb-4">Terms and Conditions</h1>
          <p className="text-zinc-400 max-w-2xl mx-auto">
            Please read these terms carefully before using our service
          </p>
        </div>

        <div className="space-y-8 animate-fade-in" style={{ animationDelay: '0.1s' }}>
          {/* Acceptance */}
          <section className="surface rounded-2xl p-8 border border-zinc-800/50">
            <div className="flex items-center gap-3 mb-6">
              <Scale className="w-6 h-6 text-copper-400" />
              <h2 className="text-2xl font-semibold text-zinc-100">Acceptance of Terms</h2>
            </div>
            <div className="space-y-4 text-zinc-300">
              <p>
                By accessing and using Apsox, you accept and agree to be bound by the terms and provision of this agreement. If you do not agree to abide by the above, please do not use this service.
              </p>
              <p>
                These Terms and Conditions ("Terms") govern your access to and use of our website, services, and applications (collectively, the "Service"). Your use of the Service constitutes your agreement to these Terms.
              </p>
            </div>
          </section>

          {/* Use of Service */}
          <section className="surface rounded-2xl p-8 border border-zinc-800/50">
            <h2 className="text-2xl font-semibold text-zinc-100 mb-6">Use of Service</h2>
            <div className="space-y-4 text-zinc-300">
              <p>You agree to use the Service only for lawful purposes and in accordance with these Terms. You agree not to:</p>
              <ul className="list-disc list-inside space-y-2 text-zinc-400 ml-4">
                <li>Violate any applicable laws or regulations</li>
                <li>Infringe upon the rights of others</li>
                <li>Transmit any harmful, offensive, or illegal content</li>
                <li>Interfere with or disrupt the Service or servers</li>
                <li>Attempt to gain unauthorized access to any part of the Service</li>
                <li>Use automated systems to access the Service without permission</li>
                <li>Impersonate any person or entity</li>
                <li>Collect or store personal data about other users without consent</li>
              </ul>
            </div>
          </section>

          {/* User Accounts */}
          <section className="surface rounded-2xl p-8 border border-zinc-800/50">
            <h2 className="text-2xl font-semibold text-zinc-100 mb-6">User Accounts</h2>
            <div className="space-y-4 text-zinc-300">
              <p>
                To access certain features of the Service, you may be required to create an account. You are responsible for:
              </p>
              <ul className="list-disc list-inside space-y-2 text-zinc-400 ml-4">
                <li>Maintaining the confidentiality of your account credentials</li>
                <li>All activities that occur under your account</li>
                <li>Providing accurate and complete information</li>
                <li>Notifying us immediately of any unauthorized use</li>
              </ul>
              <p>
                We reserve the right to suspend or terminate accounts that violate these Terms or engage in fraudulent, abusive, or illegal activity.
              </p>
            </div>
          </section>

          {/* Intellectual Property */}
          <section className="surface rounded-2xl p-8 border border-zinc-800/50">
            <h2 className="text-2xl font-semibold text-zinc-100 mb-6">Intellectual Property</h2>
            <div className="space-y-4 text-zinc-300">
              <p>
                The Service and its original content, features, and functionality are owned by Apsox and are protected by international copyright, trademark, patent, trade secret, and other intellectual property laws.
              </p>
              <p>
                You may not modify, reproduce, distribute, create derivative works, publicly display, or commercially exploit any content from the Service without our express written permission.
              </p>
            </div>
          </section>

          {/* User Content */}
          <section className="surface rounded-2xl p-8 border border-zinc-800/50">
            <h2 className="text-2xl font-semibold text-zinc-100 mb-6">User Content</h2>
            <div className="space-y-4 text-zinc-300">
              <p>
                You retain ownership of any content you post, upload, or share on the Service ("User Content"). By posting User Content, you grant us a worldwide, non-exclusive, royalty-free license to use, reproduce, modify, and distribute your User Content for the purpose of operating and promoting the Service.
              </p>
              <p>
                You are solely responsible for your User Content and represent that you have all necessary rights to grant us the license described above. We reserve the right to remove any User Content that violates these Terms.
              </p>
            </div>
          </section>

          {/* Prohibited Conduct */}
          <section className="surface rounded-2xl p-8 border border-zinc-800/50">
            <div className="flex items-center gap-3 mb-6">
              <AlertTriangle className="w-6 h-6 text-copper-400" />
              <h2 className="text-2xl font-semibold text-zinc-100">Prohibited Conduct</h2>
            </div>
            <div className="space-y-4 text-zinc-300">
              <p>You agree not to engage in any of the following prohibited activities:</p>
              <ul className="list-disc list-inside space-y-2 text-zinc-400 ml-4">
                <li>Harassment, bullying, or threatening other users</li>
                <li>Spamming or sending unsolicited messages</li>
                <li>Sharing false, misleading, or defamatory information</li>
                <li>Violating privacy rights of others</li>
                <li>Distributing malware or harmful code</li>
                <li>Engaging in any activity that could harm the Service or its users</li>
              </ul>
            </div>
          </section>

          {/* Limitation of Liability */}
          <section className="surface rounded-2xl p-8 border border-zinc-800/50">
            <h2 className="text-2xl font-semibold text-zinc-100 mb-6">Limitation of Liability</h2>
            <div className="space-y-4 text-zinc-300">
              <p>
                TO THE MAXIMUM EXTENT PERMITTED BY LAW, APSOX SHALL NOT BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES, OR ANY LOSS OF PROFITS OR REVENUES, WHETHER INCURRED DIRECTLY OR INDIRECTLY, OR ANY LOSS OF DATA, USE, GOODWILL, OR OTHER INTANGIBLE LOSSES.
              </p>
              <p>
                Our total liability for any claims arising from or related to the Service shall not exceed the amount you paid us in the twelve (12) months preceding the claim.
              </p>
            </div>
          </section>

          {/* Indemnification */}
          <section className="surface rounded-2xl p-8 border border-zinc-800/50">
            <h2 className="text-2xl font-semibold text-zinc-100 mb-6">Indemnification</h2>
            <div className="space-y-4 text-zinc-300">
              <p>
                You agree to indemnify, defend, and hold harmless Apsox and its officers, directors, employees, and agents from and against any claims, liabilities, damages, losses, and expenses, including reasonable attorneys' fees, arising out of or in any way connected with your access to or use of the Service or your violation of these Terms.
              </p>
            </div>
          </section>

          {/* Termination */}
          <section className="surface rounded-2xl p-8 border border-zinc-800/50">
            <h2 className="text-2xl font-semibold text-zinc-100 mb-6">Termination</h2>
            <div className="space-y-4 text-zinc-300">
              <p>
                We may terminate or suspend your account and access to the Service immediately, without prior notice or liability, for any reason, including if you breach these Terms.
              </p>
              <p>
                Upon termination, your right to use the Service will immediately cease. All provisions of these Terms that by their nature should survive termination shall survive termination.
              </p>
            </div>
          </section>

          {/* Changes to Terms */}
          <section className="surface rounded-2xl p-8 border border-zinc-800/50">
            <h2 className="text-2xl font-semibold text-zinc-100 mb-6">Changes to Terms</h2>
            <div className="space-y-4 text-zinc-300">
              <p>
                We reserve the right to modify or replace these Terms at any time. If a revision is material, we will provide at least 30 days notice prior to any new terms taking effect.
              </p>
              <p>
                What constitutes a material change will be determined at our sole discretion. Your continued use of the Service after any changes constitutes acceptance of the new Terms.
              </p>
            </div>
          </section>

          {/* Governing Law */}
          <section className="surface rounded-2xl p-8 border border-zinc-800/50">
            <h2 className="text-2xl font-semibold text-zinc-100 mb-6">Governing Law</h2>
            <div className="space-y-4 text-zinc-300">
              <p>
                These Terms shall be governed by and construed in accordance with the laws of the State of California, United States, without regard to its conflict of law provisions.
              </p>
              <p>
                Any disputes arising from these Terms or the Service shall be resolved in the state and federal courts located in San Francisco, California.
              </p>
            </div>
          </section>

          {/* Contact */}
          <section className="surface rounded-2xl p-8 border border-zinc-800/50">
            <div className="flex items-center gap-3 mb-6">
              <Shield className="w-6 h-6 text-copper-400" />
              <h2 className="text-2xl font-semibold text-zinc-100">Questions?</h2>
            </div>
            <p className="text-zinc-300 mb-4">
              If you have any questions about these Terms, please contact us at{' '}
              <a href="mailto:legal@apsox.com" className="text-copper-400 hover:text-copper-300 transition-colors">
                legal@apsox.com
              </a>
            </p>
            <p className="text-zinc-400 text-sm">
              Last updated: {new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}

