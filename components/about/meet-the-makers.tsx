interface Maker {
    name: string;
    role: string;
    specialty: string;
    bio: string;
    collectionHandle?: string;
}

// No photos until the makers supply their own. Stock portraits under real names were
// removed (AGENTS.md content rule: no stock headshots). Each maker is shown as a
// catalog entry: a large initial, name, role and craft.
// TODO(james): rewrite the bios in your own words; optionally add real photos.

const makers: Maker[] = [
    {
        name: 'Karen Sifford',
        role: 'Co-Founder & Lead Artisan',
        specialty: 'Tie-Dye, Jewelry, and more',
        bio: 'With 20+ years of experience, Karen is a badass artisan who pours her heart and soul into every piece she creates.',
        collectionHandle: 'tie-dye',
    },
    {
        name: 'James Putman',
        role: 'Co-Founder & Lead Artisan',
        specialty: 'Tie-Dye, Leather Goods, and more',
        bio: 'A maker of all things cool.',
        collectionHandle: 'leather',
    },
    {
        name: 'Terry Sifford',
        role: 'Jewelry Maker',
        specialty: 'Artisan Jewelry',
        bio: 'Terry is a badass artisan who pours his heart and soul into every piece he creates.',
        collectionHandle: 'jewelry',
    },
];

export default function MeetTheMakers() {
    return (
        <section className="bg-parchment py-16 lg:py-24">
            <div className="container mx-auto px-4">
                <div className="text-center mb-12">
                    <span className="text-terracotta font-medium text-sm uppercase tracking-wider">
                        The Makers
                    </span>
                    <h2 className="mt-3 text-3xl font-bold font-heading text-ink-brown sm:text-4xl">
                        Meet the Makers
                    </h2>
                    <p className="mt-4 text-lg text-earth max-w-2xl mx-auto">
                        We are Wildenflower. Everything you find in our shop is made by our
                        own hands — poured with skill, intention, and a love for the craft.
                    </p>
                </div>

                <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
                    {makers.map((maker) => (
                        <article
                            key={maker.name}
                            className="bg-cream border border-gold/40 rounded-lg p-6 sm:p-8"
                        >
                            <div className="flex items-baseline gap-4 border-b border-gold/40 pb-4">
                                <span
                                    aria-hidden="true"
                                    className="font-heading text-6xl leading-none text-terracotta"
                                >
                                    {maker.name.charAt(0)}
                                </span>
                                <div>
                                    <h3 className="font-heading text-2xl text-ink-brown">
                                        {maker.name}
                                    </h3>
                                    <p className="text-terracotta text-sm">
                                        {maker.role}
                                    </p>
                                </div>
                            </div>
                            <p className="catalog-label text-sage-ink mt-4">
                                {maker.specialty}
                            </p>
                            <p className="mt-3 text-earth leading-relaxed">
                                {maker.bio}
                            </p>
                        </article>
                    ))}
                </div>
            </div>
        </section>
    );
}
