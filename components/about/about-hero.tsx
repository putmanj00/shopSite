import Image from 'next/image';

export default function AboutHero() {
    return (
        <section className="relative bg-forest text-white overflow-visible">
            {/* Background Image — mushroom header */}
            <div className="absolute inset-0 overflow-hidden">
                <Image
                    src="/assets/images/headers/botanical-header-large-about.png"
                    alt="Botanical mushroom illustration"
                    fill
                    className="object-cover opacity-40"
                    data-upscale-ok="faded backdrop at 40% under a forest overlay; source art is 1170px wide"
                    priority
                    sizes="100vw"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-forest/60 to-forest/90" />
            </div>

            {/* Content */}
            <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24 lg:py-32">
                <div className="max-w-3xl">
                    <span className="catalog-label text-gold">
                        About Wildenflower
                    </span>
                    <h1 className="mt-4 text-3xl md:text-4xl lg:text-[2.6rem] font-bold leading-tight font-heading">
                        What we make
                    </h1>
                    <p className="mt-6 text-xl text-parchment/80 leading-relaxed">
                        We dye every shirt, cut and tool every leather piece, draw every
                        print, and make most of the jewelry ourselves.
                    </p>
                </div>
            </div>

            {/* Decorative bottom curve */}
            <div className="absolute -bottom-px left-0 right-0 z-10">
                <svg
                    viewBox="0 0 1440 60"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    className="w-full h-auto block"
                    aria-hidden="true"
                    preserveAspectRatio="none"
                >
                    <path
                        d="M0 60V30C360 0 720 0 1080 30C1260 45 1380 52.5 1440 60V60H0Z"
                        fill="currentColor"
                        className="text-parchment"
                    />
                </svg>
            </div>
        </section>
    );
}
