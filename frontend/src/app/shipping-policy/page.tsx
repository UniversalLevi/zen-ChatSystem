'use client';

import { Package, Truck, Clock, Shield } from 'lucide-react';

export default function ShippingPolicyPage() {
  return (
    <main className="min-h-screen overflow-hidden relative">
      <div className="gradient-blur gradient-blur-1 opacity-30" />
      <div className="gradient-blur gradient-blur-2 opacity-30" />

      <div className="relative z-10 max-w-4xl mx-auto px-6 py-16">
        {/* Header */}
        <div className="text-center mb-12 animate-fade-in">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-copper-500 to-copper-600 flex items-center justify-center mx-auto mb-6 shadow-glow-copper">
            <Package className="w-8 h-8 text-charcoal-950" />
          </div>
          <h1 className="text-4xl font-bold text-zinc-100 mb-4">Shipping Policy</h1>
          <p className="text-zinc-400 max-w-2xl mx-auto">
            Information about our shipping methods, delivery times, and policies
          </p>
        </div>

        <div className="space-y-8 animate-fade-in" style={{ animationDelay: '0.1s' }}>
          {/* Shipping Methods */}
          <section className="surface rounded-2xl p-8 border border-zinc-800/50">
            <div className="flex items-center gap-3 mb-6">
              <Truck className="w-6 h-6 text-copper-400" />
              <h2 className="text-2xl font-semibold text-zinc-100">Shipping Methods</h2>
            </div>
            <div className="space-y-4 text-zinc-300">
              <p>
                We offer various shipping methods to meet your needs. All orders are processed and shipped from our fulfillment centers within 1-2 business days after payment confirmation.
              </p>
              <div className="space-y-3 mt-4">
                <div className="p-4 rounded-xl bg-zinc-900/50 border border-zinc-800">
                  <h3 className="font-semibold text-zinc-100 mb-2">Standard Shipping</h3>
                  <p className="text-zinc-400">5-7 business days • Free on orders over $50</p>
                </div>
                <div className="p-4 rounded-xl bg-zinc-900/50 border border-zinc-800">
                  <h3 className="font-semibold text-zinc-100 mb-2">Express Shipping</h3>
                  <p className="text-zinc-400">2-3 business days • $15.00</p>
                </div>
                <div className="p-4 rounded-xl bg-zinc-900/50 border border-zinc-800">
                  <h3 className="font-semibold text-zinc-100 mb-2">Overnight Shipping</h3>
                  <p className="text-zinc-400">Next business day • $35.00</p>
                </div>
              </div>
            </div>
          </section>

          {/* Delivery Times */}
          <section className="surface rounded-2xl p-8 border border-zinc-800/50">
            <div className="flex items-center gap-3 mb-6">
              <Clock className="w-6 h-6 text-copper-400" />
              <h2 className="text-2xl font-semibold text-zinc-100">Delivery Times</h2>
            </div>
            <div className="space-y-4 text-zinc-300">
              <p>
                Delivery times are estimates and begin from the date of shipment, not the date of order. Actual delivery times may vary based on:
              </p>
              <ul className="list-disc list-inside space-y-2 text-zinc-400 ml-4">
                <li>Shipping destination and distance</li>
                <li>Weather conditions and natural disasters</li>
                <li>Customs clearance for international orders</li>
                <li>Carrier delays beyond our control</li>
                <li>Incorrect or incomplete shipping addresses</li>
              </ul>
              <p className="mt-4">
                We are not responsible for delays caused by the shipping carrier or customs. However, we will work with you to resolve any shipping issues.
              </p>
            </div>
          </section>

          {/* International Shipping */}
          <section className="surface rounded-2xl p-8 border border-zinc-800/50">
            <h2 className="text-2xl font-semibold text-zinc-100 mb-6">International Shipping</h2>
            <div className="space-y-4 text-zinc-300">
              <p>
                We ship to most countries worldwide. International orders may be subject to:
              </p>
              <ul className="list-disc list-inside space-y-2 text-zinc-400 ml-4">
                <li>Customs duties and taxes (paid by recipient)</li>
                <li>Extended delivery times (10-21 business days)</li>
                <li>Additional shipping fees based on destination</li>
                <li>Customs clearance delays</li>
              </ul>
              <p className="mt-4">
                Please note that international customers are responsible for all customs fees, duties, and taxes. We cannot control these charges and cannot predict what they may be.
              </p>
            </div>
          </section>

          {/* Order Tracking */}
          <section className="surface rounded-2xl p-8 border border-zinc-800/50">
            <h2 className="text-2xl font-semibold text-zinc-100 mb-6">Order Tracking</h2>
            <div className="space-y-4 text-zinc-300">
              <p>
                Once your order ships, you will receive an email with a tracking number. You can use this number to track your package on the carrier's website.
              </p>
              <p>
                If you have not received a tracking number within 3 business days of placing your order, please contact our support team.
              </p>
            </div>
          </section>

          {/* Lost or Damaged Packages */}
          <section className="surface rounded-2xl p-8 border border-zinc-800/50">
            <div className="flex items-center gap-3 mb-6">
              <Shield className="w-6 h-6 text-copper-400" />
              <h2 className="text-2xl font-semibold text-zinc-100">Lost or Damaged Packages</h2>
            </div>
            <div className="space-y-4 text-zinc-300">
              <p>
                If your package is lost or damaged during shipping, please contact us immediately. We will work with the shipping carrier to resolve the issue.
              </p>
              <p>
                For damaged items, please take photos of the damaged package and items before contacting us. We may require these photos to process your claim.
              </p>
              <p>
                We are not responsible for packages that are lost or stolen after delivery confirmation. Please ensure someone is available to receive your package or provide a secure delivery location.
              </p>
            </div>
          </section>

          {/* Contact */}
          <section className="surface rounded-2xl p-8 border border-zinc-800/50">
            <h2 className="text-2xl font-semibold text-zinc-100 mb-6">Questions?</h2>
            <p className="text-zinc-300 mb-4">
              If you have any questions about our shipping policy, please contact us at{' '}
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

