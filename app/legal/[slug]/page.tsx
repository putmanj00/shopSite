import type { Metadata } from 'next';
import { DEFAULT_OG_IMAGE } from '@/lib/structured-data';
import { notFound } from 'next/navigation';
import LegalLayout from '@/components/ui/legal-layout';

const legalPages = {
    'privacy-policy': {
        title: 'Privacy Policy',
        description: 'How Wildenflower collects and protects your information.',
    },
    'terms-of-service': {
        title: 'Terms of Service',
        description: 'Terms governing use of the Wildenflower store.',
    },
    'refund-policy': {
        title: 'Refund Policy',
        description:
            'Wildenflower refund policy: all sales are final for change of mind; full refunds for damaged, wrong or lost items.',
    },
} as const;

type Slug = keyof typeof legalPages;

export function generateStaticParams() {
    return Object.keys(legalPages).map((slug) => ({ slug }));
}

export const dynamicParams = false;

export async function generateMetadata({
    params,
}: {
    params: Promise<{ slug: string }>;
}): Promise<Metadata> {
    const { slug } = await params;
    const page = legalPages[slug as Slug];
    if (!page) return { title: 'Not Found' };
    return {
        title: page.title,
        description: page.description,
        alternates: { canonical: `/legal/${slug}` },
        openGraph: {
            title: `${page.title} | Wildenflower`,
            description: page.description,
            images: [DEFAULT_OG_IMAGE],
        },
    };
}

export default async function LegalPage({
    params,
}: {
    params: Promise<{ slug: string }>;
}) {
    const { slug } = await params;
    if (!legalPages[slug as Slug]) notFound();

    const { default: Content } = await import(`@/content/legal/${slug}.mdx`);

    return (
        <LegalLayout>
            <Content />
        </LegalLayout>
    );
}
