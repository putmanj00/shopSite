import type { Metadata } from 'next';
import { PageHero } from '@/components/ui/page-hero';

export const metadata: Metadata = {
    title: 'Shipping & Returns',
    description: 'How we ship, and our all-sales-final policy.',
};

export default function ShippingReturnsPage() {
    return (
        <>
            <PageHero
                backgroundImage="/assets/images/headers/botanical-header-blog.png"
                label="Policies"
                title="Shipping & Returns"
                subtitle="How we ship your order, and our all-sales-final policy."
            />

            {/* Shipping Rates */}
            <section className="bg-parchment py-16 lg:py-24">
                <div className="container mx-auto px-4 max-w-3xl">
                    <h2 className="text-2xl font-bold font-heading text-ink-brown mb-6">
                        How Shipping Is Calculated
                    </h2>
                    <div className="bg-cream p-8 rounded-2xl shadow-sm space-y-4 text-earth leading-relaxed">
                        <p>
                            Shipping is calculated at checkout from the weight of your order and where it&apos;s
                            going. Every piece is weighed packed, so you pay the carrier&apos;s rate for that
                            package rather than a one-size flat rate.
                        </p>
                        <p>
                            You&apos;ll see the available options and their exact cost before you pay. We ship
                            within the US only.
                        </p>
                    </div>
                    <p className="mt-4 text-earth/60 text-sm">
                        All orders are shipped with tracking. Processing takes 1–2 business days.
                    </p>
                </div>
            </section>

            {/* Returns Policy */}
            <section className="bg-parchment py-12 lg:py-16">
                <div className="container mx-auto px-4 max-w-3xl">
                    <span className="catalog-label text-ink-brown/80">Returns</span>
                    <h2 className="mt-3 text-2xl font-bold font-heading text-ink-brown mb-6">
                        Returns
                    </h2>
                    <div className="bg-cream p-8 rounded-2xl shadow-sm space-y-6">
                        <div>
                            <h3 className="font-semibold text-ink-brown mb-2">All sales are final</h3>
                            <p className="text-earth text-sm leading-relaxed">
                                We don&apos;t accept returns or exchanges, and we don&apos;t offer refunds.
                            </p>
                        </div>
                        <div>
                            <h3 className="font-semibold text-ink-brown mb-2">One of a Kind</h3>
                            <p className="text-earth text-sm leading-relaxed">
                                Many pieces are one of a kind. Small differences in dye pattern, color, and texture
                                between the photo and your piece are natural, not defects.
                            </p>
                        </div>
                        <div>
                            <h3 className="font-semibold text-ink-brown mb-2">Questions about an order?</h3>
                            <p className="text-earth text-sm leading-relaxed">
                                Email us at <span className="text-primary-700">wildenflowercreations@gmail.com</span> with
                                your order number. We reply within 2 business days, usually sooner.
                            </p>
                        </div>
                    </div>
                </div>
            </section>

        </>
    );
}
