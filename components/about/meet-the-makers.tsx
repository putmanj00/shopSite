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
// Bios: Dec 14 brief, verbatim. Ashley is the only founder/owner listed.

const makers: Maker[] = [
    {
        name: 'Ashley',
        role: 'Founder & Owner',
        specialty: 'Tie-Dye, Drawings, and Jewelry',
        bio: 'Taught high school for eight years, three in math and five in art, covering ceramics, painting, drawing and fabrics. Dyes our shirts, draws, and makes jewelry.',
        collectionHandle: 'tie-dye',
    },
    {
        name: 'James',
        role: 'Leatherworker',
        specialty: 'Leather Goods and Custom Pieces',
        bio: 'Software engineer for 12 years. Does most of our leatherwork, including custom pieces, and helps with the tie-dye, art and jewelry.',
        collectionHandle: 'leather',
    },
    {
        name: 'Terry',
        role: 'Jewelry Maker',
        specialty: 'Rings and Metal Pendants',
        bio: "Ashley's dad. A former tool and die maker who has also worked in construction, IT and aerospace manufacturing. Makes our rings and metal pendants.",
        collectionHandle: 'jewelry',
    },
];

export default function MeetTheMakers() {
    return (
        <section className="bg-parchment py-16 lg:py-24">
            <div className="container mx-auto px-4">
                <div className="text-center mb-12">
                    <h2 className="text-3xl font-bold font-heading text-ink-brown sm:text-4xl">
                        Meet the Makers
                    </h2>
                    <p className="mt-4 text-lg text-earth max-w-2xl mx-auto">
                        We&apos;re a family shop in Northern Kentucky.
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
