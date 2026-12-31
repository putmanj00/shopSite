import Link from 'next/link';
import { hasPublishedBlogPosts } from '@/lib/blog';
import { filterStockedNavItems } from '@/lib/collection-visibility';
import type { NavItem } from '@/lib/shopify-helpers';

const DEFAULT_SHOP_CATEGORY_LINKS: NavItem[] = [
  { label: 'Tie-Dye', href: '/collections/tie-dye' },
  { label: 'Leather', href: '/collections/leather' },
  { label: 'Jewelry', href: '/collections/jewelry' },
  { label: 'Crystals', href: '/collections/crystals' },
  { label: 'Artwork', href: '/collections/artwork' },
];

const supportLinks = [
  { name: 'Contact Us', href: '/contact' },
  { name: 'Shipping & Returns', href: '/shipping-returns' },
  { name: 'FAQ', href: '/faq' },
  { name: 'Care Guides', href: '/care-guides' },
];

const legalLinks = [
  { name: 'Privacy Policy', href: '/legal/privacy-policy' },
  { name: 'Terms of Service', href: '/legal/terms-of-service' },
  { name: 'Refund Policy', href: '/legal/refund-policy' },
];

interface FooterProps {
  stockedHandles?: ReadonlySet<string> | null;
}

export default function Footer({ stockedHandles = null }: FooterProps) {
  const currentYear = new Date().getFullYear();

  const categoryLinks = filterStockedNavItems(DEFAULT_SHOP_CATEGORY_LINKS, stockedHandles);
  const shopLinks = [
    { name: 'Shop all', href: '/collections/all' },
    ...categoryLinks.map((item) => ({ name: item.label, href: item.href })),
    { name: 'Sold pieces', href: '/sold' },
  ];

  const companyLinks = [
    { name: 'Our Story', href: '/about' },
    ...(hasPublishedBlogPosts() ? [{ name: 'Blog', href: '/blog' }] : []),
  ];

  return (
    <footer
      // Bottom padding clears the fixed phone nav bar (shown below lg).
      className="bg-forest text-parchment/90 pb-20 lg:pb-0"
      aria-label="Site footer"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        {/* Main footer content */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 lg:gap-12">
          {/* Shop Links */}
          <div>
            <h2 className="catalog-label text-woods-ink mb-4">
              Shop
            </h2>
            <ul className="space-y-3">
              {shopLinks.map((link) => (
                <li key={link.name}>
                  <Link
                    href={link.href}
                    className="text-parchment/60 hover:text-parchment transition-colors focus-visible:text-parchment"
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Support Links */}
          <div>
            <h2 className="catalog-label text-woods-ink mb-4">
              Support
            </h2>
            <ul className="space-y-3">
              {supportLinks.map((link) => (
                <li key={link.name}>
                  <Link
                    href={link.href}
                    className="text-neutral-400 hover:text-white transition-colors focus-visible:text-white"
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Company Links */}
          <div>
            <h2 className="catalog-label text-woods-ink mb-4">
              Company
            </h2>
            <ul className="space-y-3">
              {companyLinks.map((link) => (
                <li key={link.name}>
                  <Link
                    href={link.href}
                    className="text-neutral-400 hover:text-white transition-colors focus-visible:text-white"
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Legal Links */}
          <div>
            <h2 className="catalog-label text-woods-ink mb-4">
              Legal
            </h2>
            <ul className="space-y-3">
              {legalLinks.map((link) => (
                <li key={link.name}>
                  <Link
                    href={link.href}
                    className="text-neutral-400 hover:text-white transition-colors focus-visible:text-white"
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* NAP — Name/Address/Phone (local SEO) */}
        {/* TODO: Update address and phone with confirmed Wildenflower business details */}
        <div className="border-t border-gold/20 mt-12 pt-8">
          <address className="not-italic text-sm text-parchment/70 text-center mb-6">
            <span className="font-semibold text-parchment/70">Wildenflower</span>
            {' · '}Alexandria, KY{' · '}Northern Kentucky
          </address>
        </div>

        {/* Divider */}
        <div className="border-t border-gold/10 pt-8">
          <div className="flex flex-col md:flex-row justify-between items-center gap-4">
            {/* Brand */}
            <div className="flex items-center">
              <span className="text-xl font-bold text-white font-heading tracking-wide">Wildenflower</span>
            </div>

            {/* Social Links */}
            <ul className="flex items-center gap-4">
              <li>
                <a
                  href="https://instagram.com/wildenflower/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-parchment/70 hover:text-parchment transition-colors p-3 -m-3"
                  aria-label="Follow us on Instagram"
                >
                  <svg
                    className="w-5 h-5"
                    fill="currentColor"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path
                      fillRule="evenodd"
                      d="M12.315 2c2.43 0 2.784.013 3.808.06 1.064.049 1.791.218 2.427.465a4.902 4.902 0 011.772 1.153 4.902 4.902 0 011.153 1.772c.247.636.416 1.363.465 2.427.048 1.067.06 1.407.06 4.123v.08c0 2.643-.012 2.987-.06 4.043-.049 1.064-.218 1.791-.465 2.427a4.902 4.902 0 01-1.153 1.772 4.902 4.902 0 01-1.772 1.153c-.636.247-1.363.416-2.427.465-1.067.048-1.407.06-4.123.06h-.08c-2.643 0-2.987-.012-4.043-.06-1.064-.049-1.791-.218-2.427-.465a4.902 4.902 0 01-1.772-1.153 4.902 4.902 0 01-1.153-1.772c-.247-.636-.416-1.363-.465-2.427-.047-1.024-.06-1.379-.06-3.808v-.63c0-2.43.013-2.784.06-3.808.049-1.064.218-1.791.465-2.427a4.902 4.902 0 011.153-1.772A4.902 4.902 0 015.45 2.525c.636-.247 1.363-.416 2.427-.465C8.901 2.013 9.256 2 11.685 2h.63zm-.081 1.802h-.468c-2.456 0-2.784.011-3.807.058-.975.045-1.504.207-1.857.344-.467.182-.8.398-1.15.748-.35.35-.566.683-.748 1.15-.137.353-.3.882-.344 1.857-.047 1.023-.058 1.351-.058 3.807v.468c0 2.456.011 2.784.058 3.807.045.975.207 1.504.344 1.857.182.466.399.8.748 1.15.35.35.683.566 1.15.748.353.137.882.3 1.857.344 1.054.048 1.37.058 4.041.058h.08c2.597 0 2.917-.01 3.96-.058.976-.045 1.505-.207 1.858-.344.466-.182.8-.398 1.15-.748.35-.35.566-.683.748-1.15.137-.353.3-.882.344-1.857.048-1.055.058-1.37.058-4.041v-.08c0-2.597-.01-2.917-.058-3.96-.045-.976-.207-1.505-.344-1.858a3.097 3.097 0 00-.748-1.15 3.098 3.098 0 00-1.15-.748c-.353-.137-.882-.3-1.857-.344-1.023-.047-1.351-.058-3.807-.058zM12 6.865a5.135 5.135 0 110 10.27 5.135 5.135 0 010-10.27zm0 1.802a3.333 3.333 0 100 6.666 3.333 3.333 0 000-6.666zm5.338-3.205a1.2 1.2 0 110 2.4 1.2 1.2 0 010-2.4z"
                      clipRule="evenodd"
                    />
                  </svg>
                </a>
              </li>
            </ul>

            {/* Copyright */}
            <p className="text-sm text-parchment/70">
              © {currentYear} Wildenflower. All rights reserved.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
