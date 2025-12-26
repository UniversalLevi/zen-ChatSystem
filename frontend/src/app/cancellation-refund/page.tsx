'use client';

import { RotateCcw, XCircle, Clock, CreditCard, CheckCircle } from 'lucide-react';

export default function CancellationRefundPage() {
  return (
    <main className="min-h-screen overflow-hidden relative">
      <div className="gradient-blur gradient-blur-1 opacity-30" />
      <div className="gradient-blur gradient-blur-2 opacity-30" />

      <div className="relative z-10 max-w-4xl mx-auto px-6 py-16">
        {/* Header */}
        <div className="text-center mb-12 animate-fade-in">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-copper-500 to-copper-600 flex items-center justify-center mx-auto mb-6 shadow-glow-copper">
            <RotateCcw className="w-8 h-8 text-charcoal-950" />
          </div>
          <h1 className="text-4xl font-bold text-zinc-100 mb-4">Cancellation and Refund Policy</h1>
          <p className="text-zinc-400 max-w-2xl mx-auto">
            Information about canceling orders and requesting refunds
          </p>
        </div>

        <div className="space-y-8 animate-fade-in" style={{ animationDelay: '0.1s' }}>
          {/* Cancellation Policy */}
          <section className="surface rounded-2xl p-8 border border-zinc-800/50">
            <div className="flex items-center gap-3 mb-6">
              <XCircle className="w-6 h-6 text-copper-400" />
              <h2 className="text-2xl font-semibold text-zinc-100">Order Cancellation</h2>
            </div>
            <div className="space-y-4 text-zinc-300">
              <p>
                You may cancel your order at any time before it has been shipped. Once an order has been shipped, it cannot be canceled, but you may return it according to our return policy.
              </p>
              <div className="p-4 rounded-xl bg-zinc-900/50 border border-zinc-800 mt-4">
                <h3 className="font-semibold text-zinc-100 mb-2">To Cancel an Order:</h3>
                <ol className="list-decimal list-inside space-y-2 text-zinc-400 ml-2">
                  <li>Log into your account</li>
                  <li>Go to "My Orders"</li>
                  <li>Select the order you wish to cancel</li>
                  <li>Click "Cancel Order"</li>
                  <li>Or contact us at support@apsox.com</li>
                </ol>
              </div>
              <p className="mt-4">
                If your order has already been processed or shipped, you will need to wait for delivery and then initiate a return instead.
              </p>
            </div>
          </section>

          {/* Refund Policy */}
          <section className="surface rounded-2xl p-8 border border-zinc-800/50">
            <div className="flex items-center gap-3 mb-6">
              <CreditCard className="w-6 h-6 text-copper-400" />
              <h2 className="text-2xl font-semibold text-zinc-100">Refund Policy</h2>
            </div>
            <div className="space-y-4 text-zinc-300">
              <p>
                We offer refunds for eligible items within 30 days of purchase. To be eligible for a refund, items must be:
              </p>
              <ul className="list-disc list-inside space-y-2 text-zinc-400 ml-4">
                <li>Unused and in original condition</li>
                <li>In original packaging with all tags attached</li>
                <li>Accompanied by proof of purchase</li>
              </ul>
              <div className="p-4 rounded-xl bg-green-500/20 border border-green-500/50 mt-4">
                <h3 className="font-semibold text-green-400 mb-2 flex items-center gap-2">
                  <CheckCircle className="w-5 h-5" />
                  Eligible for Refund
                </h3>
                <ul className="list-disc list-inside space-y-1 text-green-300/80 ml-2">
                  <li>Defective or damaged items</li>
                  <li>Items received that differ from description</li>
                  <li>Items not received (after investigation)</li>
                  <li>Duplicate charges</li>
                </ul>
              </div>
              <div className="p-4 rounded-xl bg-red-500/20 border border-red-500/50 mt-4">
                <h3 className="font-semibold text-red-400 mb-2">Not Eligible for Refund</h3>
                <ul className="list-disc list-inside space-y-1 text-red-300/80 ml-2">
                  <li>Items damaged by misuse or normal wear</li>
                  <li>Items returned after 30 days</li>
                  <li>Digital products that have been downloaded</li>
                  <li>Custom or personalized items</li>
                  <li>Items without proof of purchase</li>
                </ul>
              </div>
            </div>
          </section>

          {/* Refund Process */}
          <section className="surface rounded-2xl p-8 border border-zinc-800/50">
            <h2 className="text-2xl font-semibold text-zinc-100 mb-6">Refund Process</h2>
            <div className="space-y-4 text-zinc-300">
              <div className="space-y-3">
                <div className="flex items-start gap-4">
                  <div className="w-8 h-8 rounded-lg bg-copper-500/20 flex items-center justify-center flex-shrink-0 mt-1">
                    <span className="text-copper-400 font-semibold">1</span>
                  </div>
                  <div>
                    <h3 className="font-semibold text-zinc-100 mb-1">Request a Refund</h3>
                    <p className="text-zinc-400">Contact us at support@apsox.com or use the return form in your account.</p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="w-8 h-8 rounded-lg bg-copper-500/20 flex items-center justify-center flex-shrink-0 mt-1">
                    <span className="text-copper-400 font-semibold">2</span>
                  </div>
                  <div>
                    <h3 className="font-semibold text-zinc-100 mb-1">Return the Item</h3>
                    <p className="text-zinc-400">We'll provide a return shipping label. Package the item securely in its original packaging.</p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="w-8 h-8 rounded-lg bg-copper-500/20 flex items-center justify-center flex-shrink-0 mt-1">
                    <span className="text-copper-400 font-semibold">3</span>
                  </div>
                  <div>
                    <h3 className="font-semibold text-zinc-100 mb-1">Inspection</h3>
                    <p className="text-zinc-400">We'll inspect the returned item within 5-7 business days of receipt.</p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="w-8 h-8 rounded-lg bg-copper-500/20 flex items-center justify-center flex-shrink-0 mt-1">
                    <span className="text-copper-400 font-semibold">4</span>
                  </div>
                  <div>
                    <h3 className="font-semibold text-zinc-100 mb-1">Refund Processing</h3>
                    <p className="text-zinc-400">Once approved, refunds are processed within 5-10 business days to your original payment method.</p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Refund Timeline */}
          <section className="surface rounded-2xl p-8 border border-zinc-800/50">
            <div className="flex items-center gap-3 mb-6">
              <Clock className="w-6 h-6 text-copper-400" />
              <h2 className="text-2xl font-semibold text-zinc-100">Refund Timeline</h2>
            </div>
            <div className="space-y-4 text-zinc-300">
              <p>
                Refund processing times vary depending on your payment method:
              </p>
              <div className="space-y-3 mt-4">
                <div className="p-4 rounded-xl bg-zinc-900/50 border border-zinc-800">
                  <h3 className="font-semibold text-zinc-100 mb-2">Credit/Debit Cards</h3>
                  <p className="text-zinc-400">5-10 business days after approval</p>
                </div>
                <div className="p-4 rounded-xl bg-zinc-900/50 border border-zinc-800">
                  <h3 className="font-semibold text-zinc-100 mb-2">PayPal</h3>
                  <p className="text-zinc-400">3-5 business days after approval</p>
                </div>
                <div className="p-4 rounded-xl bg-zinc-900/50 border border-zinc-800">
                  <h3 className="font-semibold text-zinc-100 mb-2">Bank Transfer</h3>
                  <p className="text-zinc-400">7-14 business days after approval</p>
                </div>
              </div>
              <p className="mt-4 text-zinc-400">
                Note: Refunds may take additional time to appear in your account depending on your bank or financial institution.
              </p>
            </div>
          </section>

          {/* Partial Refunds */}
          <section className="surface rounded-2xl p-8 border border-zinc-800/50">
            <h2 className="text-2xl font-semibold text-zinc-100 mb-6">Partial Refunds</h2>
            <div className="space-y-4 text-zinc-300">
              <p>
                In some cases, we may offer partial refunds for items that are:
              </p>
              <ul className="list-disc list-inside space-y-2 text-zinc-400 ml-4">
                <li>Used but still in good condition</li>
                <li>Missing accessories or packaging</li>
                <li>Returned after the 30-day window but within 60 days</li>
              </ul>
              <p>
                Partial refund amounts are determined on a case-by-case basis and will be communicated to you before processing.
              </p>
            </div>
          </section>

          {/* Return Shipping */}
          <section className="surface rounded-2xl p-8 border border-zinc-800/50">
            <h2 className="text-2xl font-semibold text-zinc-100 mb-6">Return Shipping</h2>
            <div className="space-y-4 text-zinc-300">
              <p>
                Return shipping costs are handled as follows:
              </p>
              <ul className="list-disc list-inside space-y-2 text-zinc-400 ml-4">
                <li><strong>Defective or wrong items:</strong> We cover return shipping costs</li>
                <li><strong>Change of mind:</strong> Customer is responsible for return shipping</li>
                <li><strong>Free return label:</strong> Available for eligible returns within the first 14 days</li>
              </ul>
            </div>
          </section>

          {/* Contact */}
          <section className="surface rounded-2xl p-8 border border-zinc-800/50">
            <h2 className="text-2xl font-semibold text-zinc-100 mb-6">Need Help?</h2>
            <p className="text-zinc-300 mb-4">
              If you have questions about cancellations or refunds, please contact us at{' '}
              <a href="mailto:support@apsox.com" className="text-copper-400 hover:text-copper-300 transition-colors">
                support@apsox.com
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

