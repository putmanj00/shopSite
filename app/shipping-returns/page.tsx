import type { Metadata } from 'next';
import { PageHero } from '@/components/ui/page-hero';

// Text below is copied word for word from Shopify admin > Settings > Policies
// (Shipping Policy and Refund Policy, updated 2026-12-30). Keep the two in sync:
// checkout links to the Shopify copy.

export const metadata: Metadata = {
    title: 'Shipping & Returns',
    alternates: { canonical: '/shipping-returns' },
    description:
        'How we ship, and when we refund: all sales are final for change of mind, with full refunds for damaged, wrong or lost items.',
};

export default function ShippingReturnsPage() {
    return (
        <>
            <PageHero
                backgroundImage="/assets/images/headers/botanical-header-blog.png"
                label="Policies"
                title="Shipping & Returns"
                subtitle="How we ship your order, and when we refund it."
            />

            {/* Shipping Policy */}
            <section id="shipping-policy" className="bg-parchment py-16 lg:py-24">
                <div className="max-w-3xl mx-auto px-4 sm:px-6 ">
                    <h2 className="text-2xl font-bold font-heading text-ink-brown mb-6">Shipping Policy</h2>
                    <div className="bg-cream p-8 rounded-xl shadow-sm space-y-4 text-earth leading-relaxed">
                        <p>
                            <strong className="text-ink-brown">Where we ship.</strong> We ship within the United
                            States only.
                        </p>
                        <p>
                            <strong className="text-ink-brown">When it ships.</strong> Every piece is made or
                            finished by hand, and orders ship within 1 to 2 business days (Monday to Friday, not
                            holidays). If something comes up and we can&apos;t ship within 5 business days,
                            we&apos;ll email you a new ship date, and you can cancel for a full refund.
                        </p>
                        <p>
                            <strong className="text-ink-brown">What it costs.</strong> Shipping is based on the
                            total weight of your order. You&apos;ll see the options and their exact price at
                            checkout before you pay.
                        </p>
                        <p>
                            <strong className="text-ink-brown">Tracking.</strong> Every order ships with tracking,
                            and we email you the tracking number when it ships.
                        </p>
                        <p>
                            <strong className="text-ink-brown">Lost or missing packages.</strong> If tracking
                            hasn&apos;t moved in 7 days, or it says delivered and you can&apos;t find it, email us
                            within 14 days of the ship date. We&apos;ll open a claim with the carrier. If the
                            package can&apos;t be found, we&apos;ll refund your order in full, including shipping.
                            Since most pieces are one of a kind, we usually can&apos;t send an identical
                            replacement.
                        </p>
                        <p>
                            <strong className="text-ink-brown">Address errors.</strong> Please check your address
                            at checkout. If a package goes to the address you entered and is lost, we can&apos;t
                            refund it. If it comes back to us, we&apos;ll ship it again once you&apos;ve paid the
                            new shipping cost.
                        </p>
                    </div>
                </div>
            </section>

            {/* Refund Policy */}
            <section id="refund-policy" className="bg-parchment py-12 lg:py-16">
                <div className="max-w-3xl mx-auto px-4 sm:px-6 ">
                    <span className="catalog-label text-ink-brown">Returns</span>
                    <h2 className="mt-3 text-2xl font-bold font-heading text-ink-brown mb-6">Refund Policy</h2>
                    <div className="bg-cream p-8 rounded-xl shadow-sm space-y-4 text-earth leading-relaxed">
                        <p>
                            All sales are final. We don&apos;t take returns or exchanges for a change of mind, fit
                            or color preference, so please check measurements and photos before you buy.
                        </p>
                        <div>
                            <p>
                                <strong className="text-ink-brown">When we do refund.</strong> We&apos;ll refund
                                your order in full, including shipping, if:
                            </p>
                            <ul className="mt-2 list-disc list-inside space-y-1">
                                <li>it arrived damaged,</li>
                                <li>we sent the wrong item, or</li>
                                <li>
                                    it was lost in the mail (see{' '}
                                    <a href="#shipping-policy" className="underline">
                                        Shipping Policy
                                    </a>
                                    ).
                                </li>
                            </ul>
                        </div>
                        <p>
                            Email us within 7 days of delivery with your order number and a photo of the item and
                            packaging. We may ask you to send the item back, and if we do, we&apos;ll email you a
                            prepaid label. Once we&apos;ve confirmed it, we refund to your original payment method
                            within 5 business days.
                        </p>
                        <p>
                            <strong className="text-ink-brown">Natural variation.</strong> Many pieces are one of
                            a kind. Small differences in dye pattern, color, stone markings and leather grain
                            between the photo and your piece are natural, not defects.
                        </p>
                        <p>
                            <strong className="text-ink-brown">Cancelling an order.</strong> Email us before your
                            order ships and we&apos;ll cancel it with a full refund. Once it has shipped, it
                            can&apos;t be cancelled.
                        </p>
                        <p>
                            <strong className="text-ink-brown">Questions.</strong> Email{' '}
                            <a href="mailto:wildenflowercreations@gmail.com" className="text-primary-700 underline">
                                wildenflowercreations@gmail.com
                            </a>{' '}
                            with your order number. We reply within 2 business days, usually sooner.
                        </p>
                    </div>
                </div>
            </section>
        </>
    );
}
