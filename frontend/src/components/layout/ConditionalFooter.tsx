'use client';

import { usePathname } from 'next/navigation';
import { Footer } from './Footer';

// Pages where footer should be shown
const FOOTER_PAGES = [
  '/',
  '/terms',
  '/privacy',
  '/cancellation-refund',
  '/shipping-policy',
  '/contact',
];

export function ConditionalFooter() {
  const pathname = usePathname();
  const shouldShowFooter = FOOTER_PAGES.includes(pathname);

  if (!shouldShowFooter) {
    return null;
  }

  return <Footer />;
}

