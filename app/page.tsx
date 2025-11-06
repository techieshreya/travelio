import Image from "next/image";
import Link from "next/link";

export default function Home() {
  return (
    <div className="relative min-h-screen w-full overflow-hidden">
      {/* Full Background Image */}
      <div className="absolute inset-0 z-0">
        <Image
          src="/image.png"
          alt="Beautiful landscape"
          fill
          className="object-cover"
          priority
        />
      </div>

      {/* White Overlay with Gradient - More white at top, transparent at bottom */}
      <div className="absolute inset-0 z-5 bg-gradient-to-b from-white/80 via-white/50 to-white/10 backdrop-blur-[1px]"></div>

      {/* Content Overlay */}
      <div className="relative z-10 min-h-screen flex flex-col">
        {/* Navigation Bar */}
        <nav className="px-6 lg:px-12 py-6">
          <div className="flex items-center justify-between">
            {/* Logo */}
            <Link href="/" className="flex items-center">
              <span className="text-xl font-bold text-primary">Travelio</span>
            </Link>

            {/* Navigation Links */}
            <div className="hidden md:flex items-center space-x-8">
              <Link
                href="#destinations"
                className="text-sm font-medium text-foreground hover:text-primary transition-colors"
              >
                Destinations
              </Link>
              <Link
                href="#itineraries"
                className="text-sm font-medium text-foreground hover:text-primary transition-colors"
              >
                Itineraries
              </Link>
              <Link
                href="#about"
                className="text-sm font-medium text-foreground hover:text-primary transition-colors"
              >
                About
              </Link>
              <Link
                href="#contact"
                className="text-sm font-medium text-foreground hover:text-primary transition-colors"
              >
                Contact
              </Link>
            </div>

            {/* CTA Button */}
            <Link
              href="/login"
              className="px-6 py-2.5 bg-foreground text-background text-sm font-semibold rounded-full hover:bg-primary hover:text-primary-foreground transition-colors"
            >
              Get Started
            </Link>
          </div>
        </nav>

        {/* Hero Content */}
        <div className="flex-1 flex flex-col items-center justify-center px-6 lg:px-12 py-16 lg:py-24 text-center">
          {/* Trust Badge */}
          <div className="mb-8 flex items-center gap-2 bg-white/70 backdrop-blur-sm px-4 py-2 rounded-full shadow-md mx-auto w-fit">
            <div className="flex -space-x-2">
              <div className="w-6 h-6 rounded-full bg-gradient-to-br from-primary/60 to-primary border-2 border-white" />
              <div className="w-6 h-6 rounded-full bg-gradient-to-br from-accent/60 to-accent border-2 border-white" />
              <div className="w-6 h-6 rounded-full bg-gradient-to-br from-secondary/60 to-secondary border-2 border-white" />
            </div>
            <span className="text-xs font-medium text-foreground">
              Trusted by 5000+ Travelers Worldwide
            </span>
          </div>

          {/* Main Heading */}
          <h1 className="max-w-4xl mx-auto mb-6">
            <span className="block text-4xl sm:text-5xl lg:text-6xl font-bold text-foreground mb-2">
              Plan Your Perfect
            </span>
            <span className="block text-4xl sm:text-5xl lg:text-6xl font-bold text-primary">
              Travel Adventure
            </span>
          </h1>

          {/* Subheading */}
          <p className="max-w-2xl mx-auto text-base sm:text-lg text-muted-foreground mb-10 leading-relaxed">
            Create personalized itineraries, discover amazing destinations,
            <br className="hidden sm:block" />
            and share your travel experiences — all in one place.
          </p>

          {/* CTA Button */}
          <Link
            href="/signup"
            className="inline-flex items-center justify-center px-8 py-4 bg-primary text-primary-foreground text-base font-semibold rounded-full hover:bg-primary/90 transition-all hover:scale-105 shadow-lg"
          >
            Start Planning Your Trip
          </Link>
        </div>
      </div>
    </div>
  );
}
