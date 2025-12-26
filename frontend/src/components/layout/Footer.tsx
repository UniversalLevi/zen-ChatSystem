'use client';

import Link from 'next/link';
import { MessageSquare, Mail } from 'lucide-react';

export function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-zinc-800/50 bg-zinc-950/50 backdrop-blur-sm">
      <div className="max-w-7xl mx-auto px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
          {/* Brand */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-copper-500 to-copper-600 flex items-center justify-center shadow-glow-copper">
                <MessageSquare className="w-5 h-5 text-charcoal-950" />
              </div>
              <span className="text-xl font-semibold text-zinc-100">Apsox</span>
            </div>
            <p className="text-zinc-400 text-sm">
              A sophisticated platform for meaningful connections and real-time communication.
            </p>
            <a
              href="mailto:support@apsox.com"
              className="flex items-center gap-2 text-zinc-400 hover:text-copper-400 transition-colors text-sm"
            >
              <Mail className="w-4 h-4" />
              support@apsox.com
            </a>
          </div>

          {/* Legal */}
          <div>
            <h3 className="font-semibold text-zinc-100 mb-4">Legal</h3>
            <ul className="space-y-2">
              <li>
                <Link
                  href="/terms"
                  className="text-zinc-400 hover:text-copper-400 transition-colors text-sm"
                >
                  Terms and Conditions
                </Link>
              </li>
              <li>
                <Link
                  href="/privacy"
                  className="text-zinc-400 hover:text-copper-400 transition-colors text-sm"
                >
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link
                  href="/cancellation-refund"
                  className="text-zinc-400 hover:text-copper-400 transition-colors text-sm"
                >
                  Cancellation & Refunds
                </Link>
              </li>
            </ul>
          </div>

          {/* Policies */}
          <div>
            <h3 className="font-semibold text-zinc-100 mb-4">Policies</h3>
            <ul className="space-y-2">
              <li>
                <Link
                  href="/shipping-policy"
                  className="text-zinc-400 hover:text-copper-400 transition-colors text-sm"
                >
                  Shipping Policy
                </Link>
              </li>
              <li>
                <Link
                  href="/contact"
                  className="text-zinc-400 hover:text-copper-400 transition-colors text-sm"
                >
                  Contact Us
                </Link>
              </li>
            </ul>
          </div>

          {/* Support */}
          <div>
            <h3 className="font-semibold text-zinc-100 mb-4">Support</h3>
            <ul className="space-y-2">
              <li>
                <Link
                  href="/contact"
                  className="text-zinc-400 hover:text-copper-400 transition-colors text-sm"
                >
                  Help Center
                </Link>
              </li>
              <li>
                <a
                  href="mailto:support@apsox.com"
                  className="text-zinc-400 hover:text-copper-400 transition-colors text-sm"
                >
                  Email Support
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-8 border-t border-zinc-800/50 flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-zinc-500 text-sm">
            © {currentYear} Apsox. All rights reserved.
          </p>
          <div className="flex items-center gap-6">
            <Link
              href="/terms"
              className="text-zinc-500 hover:text-zinc-400 transition-colors text-xs"
            >
              Terms
            </Link>
            <Link
              href="/privacy"
              className="text-zinc-500 hover:text-zinc-400 transition-colors text-xs"
            >
              Privacy
            </Link>
            <Link
              href="/contact"
              className="text-zinc-500 hover:text-zinc-400 transition-colors text-xs"
            >
              Contact
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

