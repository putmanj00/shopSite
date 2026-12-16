interface TimelineEvent {
    year: string;
    title: string;
    description: string;
}

// Only facts James has confirmed (Dec 14): the shop started in 2021.
// The old 2018–2026 entries were invented and are gone.
// TODO(james): replace the "Where we're headed" placeholder with real text.
const events: TimelineEvent[] = [
    {
        year: '2021',
        title: 'The shop starts',
        description: 'Wildenflower started in 2021.',
    },
    {
        year: 'Next',
        title: "Where we're headed",
        description: 'Coming soon.',
    },
];

export default function BrandTimeline() {
    return (
        <section className="bg-parchment py-16 lg:py-24">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="text-center mb-12">
                    <h2 className="text-3xl font-bold text-ink-brown sm:text-4xl font-heading">
                        Our story
                    </h2>
                </div>

                <div className="max-w-4xl mx-auto">
                    <ol className="relative border-l-2 border-gold/30 ml-4 lg:ml-0 lg:border-l-0">
                        {events.map((event, index) => (
                            <li
                                key={event.year}
                                className={`mb-10 ml-6 lg:ml-0 lg:grid lg:grid-cols-9 lg:gap-8 ${index % 2 === 0 ? '' : 'lg:text-right'
                                    }`}
                            >
                                {/* Mobile: Left timeline dot */}
                                <span
                                    className="absolute -left-3 flex h-6 w-6 items-center justify-center rounded-full bg-sage ring-4 ring-parchment lg:hidden"
                                    aria-hidden="true"
                                >
                                    <span className="h-2 w-2 rounded-full bg-parchment" />
                                </span>

                                {/* Desktop: Alternating layout */}
                                <div
                                    className={`lg:col-span-4 ${index % 2 === 0 ? 'lg:order-1' : 'lg:order-3'}`}
                                >
                                    <div
                                        className={`bg-white rounded-xl p-6 ${index % 2 === 0 ? '' : 'lg:ml-auto'}`}
                                    >
                                        <h3 className="text-lg font-semibold text-ink-brown">
                                            {event.title}
                                        </h3>
                                        <p className="mt-2 text-earth leading-relaxed">
                                            {event.description}
                                        </p>
                                    </div>
                                </div>

                                {/* Desktop: Center dot */}
                                <div className="hidden lg:flex lg:col-span-1 lg:order-2 justify-center">
                                    <div className="relative flex flex-col items-center">
                                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-sage shadow-md">
                                            <span className="h-2 w-2 rounded-full bg-parchment" />
                                        </span>
                                        <span className="relative z-10 mt-2 bg-parchment px-2 text-sm font-bold text-primary-700">
                                            {event.year}
                                        </span>
                                        {index < events.length - 1 && (
                                            <div
                                                className="absolute top-10 h-24 w-0.5 bg-gold/30"
                                                aria-hidden="true"
                                            />
                                        )}
                                    </div>
                                </div>

                                {/* Mobile: Year badge */}
                                <time className="mb-2 text-sm font-bold text-primary-700 lg:hidden">
                                    {event.year}
                                </time>

                                {/* Desktop: Empty space for alternating */}
                                <div
                                    className={`hidden lg:block lg:col-span-4 ${index % 2 === 0 ? 'lg:order-3' : 'lg:order-1'}`}
                                />
                            </li>
                        ))}
                    </ol>
                </div>
            </div>
        </section>
    );
}
