import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Sprout,
  Compass,
  Layers,
  ShoppingBag,
  Landmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
  ShieldCheck,
  TrendingUp,
  Droplets,
  Cpu,
  Mail,
} from 'lucide-react';
import { BrandLogo } from '../components/common/BrandLogo';

export function LandingPage() {
  const [activeSolution, setActiveSolution] = useState('precision');
  const [activeTestimonial, setActiveTestimonial] = useState(0);

  const solutions = [
    {
      id: 'irrigation',
      name: 'Smart Irrigation',
      title: 'Real-Time Soil Hydration & Evapotranspiration',
      desc: 'Synchronizes field watering schedules with Open-Meteo 44-day live rainfall and ISRIC root-zone water capacity to eliminate irrigation waste.',
      stat: '38%',
      statLabel: 'Water Saved Annually',
      image: 'https://images.unsplash.com/photo-1563514227147-6d2ff665a6a0?auto=format&fit=crop&w=900&q=80',
    },
    {
      id: 'precision',
      name: 'Farming Methods',
      title: 'Precision Agricultural Planning',
      desc: 'Precision farming optimizes crop selection and field operations by managing inputs such as soil nutrients, water availability, and historical production data. Our hybrid ML engine pairs 246k+ Indian harvest observations with satellite intelligence to maximize per-hectare profit.',
      stat: '42%',
      statLabel: 'Net Yield Enhancement',
      image: 'https://images.unsplash.com/photo-1586771107445-d3ca888129ff?auto=format&fit=crop&w=900&q=80',
    },
    {
      id: 'vertical',
      name: 'Residential Gardening',
      title: 'Urban Balcony & Terrace Cultivation',
      desc: 'Engineered for Indian homes. Automatically recommends optimal plants from 45 native varieties based on balcony direction, sunlight hours, and container dimensions.',
      stat: '45+',
      statLabel: 'Native Varieties Cataloged',
      image: 'https://images.unsplash.com/photo-1585320806297-9794b3e4eeae?auto=format&fit=crop&w=900&q=80',
    },
    {
      id: 'schemes',
      name: 'MSP Floor Security',
      title: 'Official 2024-25 CACP Price Assurance',
      desc: 'Integrated CACP minimum support prices across 22 major Kharif & Rabi field crops with verified production costs (A2+FL) and return analysis.',
      stat: '₹2,400+',
      statLabel: 'Per Quintal Base Floor Rate',
      image: 'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=900&q=80',
    },
    {
      id: 'market',
      name: 'Certified Supplies',
      title: 'Direct Farm-Gate Equipment & Bio-Inputs',
      desc: 'Essential ICAR-grade fertilizers, neem cakes, forged steel tools, and micro-drip kits delivered directly to rural and urban pin codes.',
      stat: '100%',
      statLabel: 'Verified Quality Guarantee',
      image: 'https://images.unsplash.com/photo-1615811361523-6bd03d7748e7?auto=format&fit=crop&w=900&q=80',
    },
  ];

  const currentSol = solutions.find((s) => s.id === activeSolution) || solutions[1];

  const testimonials = [
    {
      quote:
        'I rise before the sun every morning to care for my crops and soil. With KrishiRakshak’s district advisory, we switched to drought-resilient mustard during the dry spell, increasing our seasonal harvest significantly.',
      author: 'Anup Kumar',
      role: 'Progressive Farmer, Barabanki (Uttar Pradesh)',
      photo: 'https://images.unsplash.com/photo-1615811361523-6bd03d7748e7?auto=format&fit=crop&w=800&q=80',
    },
    {
      quote:
        'The CACP MSP insights and live weather data gave me complete confidence when selling my wheat produce. No middleman could mislead us about the government floor rate.',
      author: 'Harpreet Singh',
      role: 'Wheat & Mustard Grower, Ludhiana (Punjab)',
      photo: 'https://images.unsplash.com/photo-1595974482597-4b8da8879bc5?auto=format&fit=crop&w=800&q=80',
    },
    {
      quote:
        'Managing our terrace vegetable garden in Pune used to be guesswork. The 4-stage lifecycle guide and organic pest remedies helped our cherry tomatoes and tulsi thrive.',
      author: 'Priya Deshmukh',
      role: 'Urban Gardener, Pune (Maharashtra)',
      photo: 'https://images.unsplash.com/photo-1592982537447-7440770cbfc9?auto=format&fit=crop&w=800&q=80',
    },
  ];

  const articles = [
    {
      date: 'June 18, 2024',
      title: 'Boost Your Harvest With Sustainable Micro-Irrigation',
      desc: 'Discover eco-friendly drip techniques that revitalize soil moisture and conserve root-zone water in hot Indian seasons.',
      image: 'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=800&q=80',
      link: '/news',
    },
    {
      date: 'June 15, 2024',
      title: 'Innovations Turning Indian Farming into Future Tech',
      desc: 'Explore how satellite GIS telemetry and machine learning models are empowering 652 Indian agricultural districts.',
      image: 'https://images.unsplash.com/photo-1586771107445-d3ca888129ff?auto=format&fit=crop&w=800&q=80',
      link: '/news',
    },
    {
      date: 'June 12, 2024',
      title: 'Seasonal Kharif & Rabi Advisory for Bountiful Harvests',
      desc: 'Actionable crop calendar guidelines based on soil pH, rainfall accumulation, and certified high-yield varieties.',
      image: 'https://images.unsplash.com/photo-1592982537447-7440770cbfc9?auto=format&fit=crop&w=800&q=80',
      link: '/news',
    },
  ];

  return (
    <div className="min-h-screen bg-app text-main font-sans selection:bg-limeaccent selection:text-forest">
      
      {/* ================= FLOATING ECOFARM HEADER ================= */}
      <header className="sticky top-4 z-40 max-w-6xl mx-auto px-4 sm:px-6">
        <div className="bg-surface/90 dark:bg-surface/85 backdrop-blur-md border border-borderline rounded-full px-5 sm:px-7 py-3 flex items-center justify-between shadow-eco">
          
          {/* Brand Logo */}
          <Link to="/" className="hover:opacity-95 transition-opacity">
            <BrandLogo size="md" />
          </Link>

          {/* Nav Links */}
          <nav className="hidden md:flex items-center space-x-7 text-xs font-semibold text-charcoal-muted">
            <Link to="/recommend" className="hover:text-forest transition-colors">
              Advisory
            </Link>
            <Link to="/gardening" className="hover:text-forest transition-colors">
              Gardening
            </Link>
            <Link to="/shop" className="hover:text-forest transition-colors">
              Supplies
            </Link>
            <Link to="/schemes" className="hover:text-forest transition-colors">
              MSP &amp; Schemes
            </Link>
            <Link to="/news" className="hover:text-forest transition-colors">
              News
            </Link>
          </nav>

          {/* Action Launch Pill */}
          <div className="flex items-center space-x-2.5">
            <Link
              to="/recommend"
              className="px-5 py-2 rounded-full border border-borderline hover:border-forest bg-surface text-main text-xs font-semibold transition-all hover:shadow-xs"
            >
              Open Platform
            </Link>
          </div>
        </div>
      </header>

      {/* ================= HERO SECTION (EcoFarm Soft Sky Blue Gradient) ================= */}
      <section className="relative pt-12 pb-20 md:pt-16 md:pb-28 overflow-hidden bg-gradient-to-b from-[#EBF5EE] via-[#F4FAF2] to-app dark:from-[#101E17] dark:via-[#0E1712] dark:to-app">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
          
          {/* Main Hero Headline */}
          <div className="max-w-3xl mx-auto space-y-3">
            <h1 className="font-display text-4xl sm:text-6xl lg:text-7xl font-extrabold text-main tracking-tight leading-[1.08]">
              Empowering Farmers <br className="hidden sm:inline" />
              with <span className="text-forest">Smarter Agriculture</span>
            </h1>

            <p className="text-sm sm:text-base text-charcoal-muted max-w-xl mx-auto font-normal leading-relaxed">
              Helping farmers grow more, waste less, and make better decisions through district-calibrated agronomic data.
            </p>
          </div>

          {/* Dual Pill CTA Buttons */}
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3.5">
            <Link
              to="/recommend"
              className="px-7 py-3 rounded-full bg-forest hover:bg-forest-dark text-white text-xs sm:text-sm font-semibold transition-all shadow-eco hover:shadow-eco-lg flex items-center space-x-2"
            >
              <span>Explore Our Solutions</span>
              <ArrowRight className="w-4 h-4" />
            </Link>

            <Link
              to="/recommend"
              className="px-7 py-3 rounded-full bg-surface hover:bg-surface-alt border border-borderline text-main text-xs sm:text-sm font-semibold transition-all shadow-xs"
            >
              Run District Advisory
            </Link>
          </div>

          {/* Key Metric Counters */}
          <div className="pt-6 flex items-center justify-center space-x-12 sm:space-x-16 text-left">
            <div>
              <div className="font-display text-2xl sm:text-3xl font-extrabold text-main">
                240k+
              </div>
              <div className="text-[11px] font-medium text-charcoal-muted">
                Harvest Records Mapped
              </div>
            </div>
            <div className="h-8 w-px bg-borderline" />
            <div>
              <div className="font-display text-2xl sm:text-3xl font-extrabold text-forest">
                98%
              </div>
              <div className="text-[11px] font-medium text-charcoal-muted">
                Agro-Climatic Match Accuracy
              </div>
            </div>
          </div>

          {/* Hero Photography Showcase */}
          <div className="pt-8 max-w-4xl mx-auto">
            <div className="relative rounded-3xl overflow-hidden border border-borderline/80 shadow-eco-xl bg-surface">
              <img
                src="https://images.unsplash.com/photo-1595974482597-4b8da8879bc5?auto=format&fit=crop&w=1400&q=80"
                alt="Empowering Farmers with Smarter Agriculture"
                className="w-full h-[320px] sm:h-[440px] object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />
              
              <div className="absolute bottom-4 left-4 right-4 sm:bottom-6 sm:left-6 sm:right-6 flex items-center justify-between text-white text-xs">
                <div className="flex items-center space-x-2 bg-black/40 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-white/20">
                  <ShieldCheck className="w-3.5 h-3.5 text-limeaccent" />
                  <span>CACP MSP 2024-25 &bull; Open-Meteo 44-Day Telemetry</span>
                </div>
                <span className="hidden sm:inline font-mono text-[11px] opacity-80">
                  652 Indian Districts
                </span>
              </div>
            </div>
          </div>

        </div>
      </section>

      {/* ================= OUR SERVICES SECTION (EcoFarm 4-Card Grid) ================= */}
      <section className="py-20 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center space-y-3 mb-12">
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-main">
            Our <span className="text-[#14533C] dark:text-[#D4F077]">Services</span>
          </h2>
          <p className="text-xs sm:text-sm text-charcoal-muted max-w-xl mx-auto">
            We Are Dedicated To Sustainable Farming, Innovative Technology, And Empowering Local Farmers.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {/* Card 1 */}
          <div className="bg-surface rounded-2xl border border-borderline p-6 hover:shadow-eco-lg transition-all space-y-4 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="w-10 h-10 rounded-xl bg-surface-alt border border-borderline flex items-center justify-center text-forest">
                <Sprout className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-main">
                  Crop Cultivation
                </h3>
                <p className="text-xs text-charcoal-muted mt-1 leading-relaxed">
                  Expert farming solutions tailored to your district, live soil pH, and seasonal rainfall.
                </p>
              </div>
            </div>
            <Link
              to="/recommend"
              className="inline-flex items-center space-x-1.5 text-xs font-semibold text-forest hover:underline pt-2"
            >
              <span>Explore Advisory</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Card 2 */}
          <div className="bg-surface rounded-2xl border border-borderline p-6 hover:shadow-eco-lg transition-all space-y-4 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="w-10 h-10 rounded-xl bg-surface-alt border border-borderline flex items-center justify-center text-forest">
                <Layers className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-main">
                  Consulting Advisory
                </h3>
                <p className="text-xs text-charcoal-muted mt-1 leading-relaxed">
                  Expert advice for maximizing crop yield, water conservation, and soil biology health.
                </p>
              </div>
            </div>
            <Link
              to="/gardening"
              className="inline-flex items-center space-x-1.5 text-xs font-semibold text-forest hover:underline pt-2"
            >
              <span>Home Gardening</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Card 3 */}
          <div className="bg-surface rounded-2xl border border-borderline p-6 hover:shadow-eco-lg transition-all space-y-4 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="w-10 h-10 rounded-xl bg-surface-alt border border-borderline flex items-center justify-center text-forest">
                <ShoppingBag className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-main">
                  Supply Chain
                </h3>
                <p className="text-xs text-charcoal-muted mt-1 leading-relaxed">
                  Direct farm delivery of certified organic fertilizers, forged tools, and micro-drip kits.
                </p>
              </div>
            </div>
            <Link
              to="/shop"
              className="inline-flex items-center space-x-1.5 text-xs font-semibold text-forest hover:underline pt-2"
            >
              <span>Order Supplies</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Card 4 */}
          <div className="bg-surface rounded-2xl border border-borderline p-6 hover:shadow-eco-lg transition-all space-y-4 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="w-10 h-10 rounded-xl bg-surface-alt border border-borderline flex items-center justify-center text-forest">
                <Landmark className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-main">
                  Agricultural Policy
                </h3>
                <p className="text-xs text-charcoal-muted mt-1 leading-relaxed">
                  Official CACP MSP floor rates (2024-25), production costs, and Central welfare schemes.
                </p>
              </div>
            </div>
            <Link
              to="/schemes"
              className="inline-flex items-center space-x-1.5 text-xs font-semibold text-forest hover:underline pt-2"
            >
              <span>View MSP Rates</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* ================= SOLUTIONS FOR AGRICULTURE (Interactive Tabbed Showcase) ================= */}
      <section className="py-20 bg-surface-alt/60 border-y border-borderline">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="text-center space-y-3 mb-14">
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-main">
              Solutions for <span className="text-[#14533C] dark:text-[#D4F077]">Agriculture</span>
            </h2>
            <p className="text-xs sm:text-sm text-charcoal-muted max-w-xl mx-auto">
              Connecting real-time environmental telemetry with high-yield agronomic precision.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            
            {/* Left Content Preview (8 cols) */}
            <div className="lg:col-span-8 bg-surface rounded-3xl border border-borderline p-6 sm:p-8 space-y-6 shadow-eco">
              <div>
                <h3 className="font-display text-2xl font-bold text-main">
                  {currentSol.title}
                </h3>
                <p className="text-xs sm:text-sm text-charcoal-muted mt-2 leading-relaxed">
                  {currentSol.desc}
                </p>
              </div>

              {/* Showcase Image */}
              <div className="relative rounded-2xl overflow-hidden aspect-[16/9] w-full border border-borderline">
                <img
                  src={currentSol.image}
                  alt={currentSol.title}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
                <div className="absolute bottom-3 left-3 text-white text-xs font-mono font-medium">
                  {currentSol.name} &bull; Powered by KrishiRakshak
                </div>
              </div>

              {/* Bottom Stat Callout */}
              <div className="flex items-center justify-between p-4 rounded-xl bg-surface-alt border border-borderline">
                <div>
                  <div className="font-display text-2xl font-extrabold text-forest">
                    {currentSol.stat}
                  </div>
                  <div className="text-xs text-charcoal-muted">
                    {currentSol.statLabel}
                  </div>
                </div>

                <Link
                  to="/recommend"
                  className="px-5 py-2 rounded-full bg-forest hover:bg-forest-dark text-white text-xs font-semibold transition-all shadow-xs"
                >
                  Launch Module
                </Link>
              </div>
            </div>

            {/* Right Vertical Pills Menu (4 cols) */}
            <div className="lg:col-span-4 space-y-2.5">
              {solutions.map((item) => {
                const isActive = activeSolution === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveSolution(item.id)}
                    className={`w-full text-left px-5 py-3.5 rounded-xl border transition-all text-xs font-semibold flex items-center justify-between ${
                      isActive
                        ? 'bg-limeaccent text-forest border-limeaccent shadow-xs'
                        : 'bg-surface border-borderline text-charcoal-muted hover:text-main hover:bg-surface-alt'
                    }`}
                  >
                    <span>{item.name}</span>
                    <ArrowRight className={`w-3.5 h-3.5 transition-transform ${isActive ? 'translate-x-1 text-forest' : 'text-charcoal-muted'}`} />
                  </button>
                );
              })}

              {/* Quick Stat Pill */}
              <div className="bg-surface rounded-2xl border border-borderline p-6 text-center space-y-1 shadow-xs mt-4">
                <div className="font-display text-3xl font-extrabold text-forest">
                  40%
                </div>
                <div className="text-xs text-charcoal-muted font-medium">
                  Net Productivity Gain Recorded
                </div>
              </div>
            </div>

          </div>

        </div>
      </section>

      {/* ================= IMPACT METRICS STRIP ================= */}
      <section className="py-14 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 border-b border-borderline">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 text-center sm:text-left">
          <div className="space-y-1">
            <div className="font-display text-3xl sm:text-4xl font-extrabold text-main">
              2.8M
            </div>
            <div className="text-xs text-charcoal-muted leading-snug">
              Hectares of Indian cropland analyzed
            </div>
          </div>

          <div className="space-y-1">
            <div className="font-display text-3xl sm:text-4xl font-extrabold text-main">
              652
            </div>
            <div className="text-xs text-charcoal-muted leading-snug">
              Official Indian agricultural districts mapped
            </div>
          </div>

          <div className="space-y-1">
            <div className="font-display text-3xl sm:text-4xl font-extrabold text-forest">
              ₹75M+
            </div>
            <div className="text-xs text-charcoal-muted leading-snug">
              CACP MSP price assurance references accessed
            </div>
          </div>

          <div className="space-y-1">
            <div className="font-display text-3xl sm:text-4xl font-extrabold text-main">
              33
            </div>
            <div className="text-xs text-charcoal-muted leading-snug">
              States &amp; UTs with hyperlocal climate models
            </div>
          </div>
        </div>
      </section>

      {/* ================= WHAT OUR FARMERS SAY (EcoFarm Full-Width Lime Banner) ================= */}
      <section className="py-20 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-[#E7FCA2] dark:bg-[#202E10] text-[#131A15] dark:text-[#EDF3EE] rounded-3xl p-8 sm:p-12 lg:p-16 border border-[#D5F580] dark:border-[#2F4217] shadow-eco-lg space-y-8">
          
          {/* Header */}
          <div className="text-center space-y-2">
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold">
              What Our <span className="text-[#14533C] dark:text-[#D4F077]">Farmers</span> Say
            </h2>
            <p className="text-xs sm:text-sm text-[#3E4A35] dark:text-[#BAC6AF]">
              Voices from the soil across 33 States and 652 Districts.
            </p>
          </div>

          {/* Testimonial Content */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
            
            {/* Farmer Photo Left */}
            <div className="md:col-span-5">
              <div className="relative rounded-2xl overflow-hidden aspect-[4/3] border-2 border-[#131A15]/10 shadow-md">
                <img
                  src={testimonials[activeTestimonial].photo}
                  alt={testimonials[activeTestimonial].author}
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            {/* Quote Right */}
            <div className="md:col-span-7 space-y-6">
              <blockquote className="font-display text-lg sm:text-xl font-medium leading-relaxed italic">
                "{testimonials[activeTestimonial].quote}"
              </blockquote>

              <div className="flex items-center justify-between pt-2 border-t border-[#131A15]/15 dark:border-[#EDF3EE]/20">
                <div>
                  <div className="font-display font-bold text-base">
                    {testimonials[activeTestimonial].author}
                  </div>
                  <div className="text-xs text-[#3E4A35] dark:text-[#BAC6AF]">
                    {testimonials[activeTestimonial].role}
                  </div>
                </div>

                {/* Slider Controls */}
                <div className="flex items-center space-x-3">
                  <span className="font-mono text-xs font-bold">
                    0{activeTestimonial + 1} / 0{testimonials.length}
                  </span>
                  <div className="flex items-center space-x-1.5">
                    <button
                      type="button"
                      onClick={() => setActiveTestimonial((prev) => (prev > 0 ? prev - 1 : testimonials.length - 1))}
                      className="w-8 h-8 rounded-full border border-[#131A15]/30 dark:border-[#EDF3EE]/40 flex items-center justify-center hover:bg-black/5 transition-colors"
                      aria-label="Previous testimonial"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTestimonial((prev) => (prev < testimonials.length - 1 ? prev + 1 : 0))}
                      className="w-8 h-8 rounded-full border border-[#131A15]/30 dark:border-[#EDF3EE]/40 flex items-center justify-center hover:bg-black/5 transition-colors"
                      aria-label="Next testimonial"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>

          </div>

        </div>
      </section>

      {/* ================= LATEST INSIGHTS & TIPS (News / Bulletins) ================= */}
      <section className="py-20 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
          <div>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-main">
              Latest Insights &amp; <span className="text-[#14533C] dark:text-[#D4F077]">Tips</span>
            </h2>
            <p className="text-xs sm:text-sm text-charcoal-muted mt-1.5">
              Verified agro-policy bulletins, monsoon trends, and expert cultivation advice.
            </p>
          </div>

          <Link
            to="/news"
            className="px-5 py-2.5 rounded-full border border-borderline hover:border-forest bg-surface text-main text-xs font-semibold transition-all shadow-xs self-start sm:self-auto"
          >
            See More Bulletins
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {articles.map((item, idx) => (
            <article
              key={idx}
              className="bg-surface rounded-2xl border border-borderline overflow-hidden hover:shadow-eco-lg transition-all flex flex-col justify-between group"
            >
              <div>
                <div className="relative aspect-[16/10] overflow-hidden bg-surface-alt">
                  <img
                    src={item.image}
                    alt={item.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute top-2.5 left-2.5 px-3 py-1 rounded-full bg-surface/90 backdrop-blur-xs text-[10px] font-mono font-semibold text-main">
                    {item.date}
                  </div>
                </div>

                <div className="p-5 space-y-2">
                  <h3 className="font-display text-base font-bold text-main leading-snug group-hover:text-forest transition-colors">
                    {item.title}
                  </h3>
                  <p className="text-xs text-charcoal-muted leading-relaxed line-clamp-2">
                    {item.desc}
                  </p>
                </div>
              </div>

              <div className="p-5 pt-0">
                <Link
                  to={item.link}
                  className="inline-flex items-center space-x-1.5 text-xs font-semibold text-forest hover:underline"
                >
                  <span>Read Article</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* ================= DEEP FOREST ECOFARM FOOTER ================= */}
      <footer className="bg-[#0F382A] text-white pt-16 pb-12 border-t border-[#1C503D]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
            {/* Brand Column */}
            <div className="md:col-span-5 space-y-4">
              <BrandLogo size="lg" variant="light" />

              <p className="text-xs text-white/70 max-w-sm leading-relaxed">
                Empowering Indian farming communities and urban cultivators with hyperlocal agro-climatic intelligence, CACP MSP rates, and evidence-based crop planning.
              </p>

              {/* Newsletter Pill Input */}
              <div className="pt-2">
                <form onSubmit={(e) => e.preventDefault()} className="relative flex items-center max-w-sm">
                  <input
                    type="email"
                    placeholder="Enter your email address"
                    className="w-full text-xs rounded-full bg-white/10 border border-white/20 pl-4 pr-12 py-3 text-white placeholder:text-white/50 focus:outline-none focus:border-limeaccent"
                  />
                  <button
                    type="submit"
                    className="absolute right-1.5 w-8 h-8 rounded-full bg-limeaccent text-[#0F382A] flex items-center justify-center font-bold hover:opacity-90 transition-opacity"
                    aria-label="Subscribe"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>
              </div>
            </div>

            {/* Quick Links */}
            <div className="md:col-span-2 space-y-3 text-xs">
              <div className="font-display font-bold text-white uppercase tracking-wider text-[11px]">
                Platform
              </div>
              <ul className="space-y-2 text-white/70">
                <li><Link to="/recommend" className="hover:text-limeaccent">Crop Advisory</Link></li>
                <li><Link to="/gardening" className="hover:text-limeaccent">Home Gardening</Link></li>
                <li><Link to="/shop" className="hover:text-limeaccent">Agri Supplies</Link></li>
                <li><Link to="/schemes" className="hover:text-limeaccent">MSP Floor Rates</Link></li>
                <li><Link to="/news" className="hover:text-limeaccent">News &amp; Bulletins</Link></li>
              </ul>
            </div>

            <div className="md:col-span-3 space-y-3 text-xs">
              <div className="font-display font-bold text-white uppercase tracking-wider text-[11px]">
                Official Resources
              </div>
              <ul className="space-y-2 text-white/70">
                <li><a href="https://cacp.dacnet.nic.in" target="_blank" rel="noreferrer" className="hover:text-limeaccent">CACP Floor Prices 2024-25</a></li>
                <li><a href="https://pmkisan.gov.in" target="_blank" rel="noreferrer" className="hover:text-limeaccent">PM-KISAN Direct Transfer</a></li>
                <li><a href="https://pmfby.gov.in" target="_blank" rel="noreferrer" className="hover:text-limeaccent">Fasal Bima Yojana (PMFBY)</a></li>
                <li><a href="https://agmarknet.gov.in" target="_blank" rel="noreferrer" className="hover:text-limeaccent">Agmarknet Live Mandi</a></li>
              </ul>
            </div>

            <div className="md:col-span-2 space-y-3 text-xs">
              <div className="font-display font-bold text-white uppercase tracking-wider text-[11px]">
                Initiative
              </div>
              <p className="text-white/60 text-[11px] leading-relaxed">
                A public service platform calibrated across 33 States &amp; 652 Indian Districts.
              </p>
            </div>
          </div>

          {/* Bottom Bar */}
          <div className="pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between text-[11px] text-white/50 gap-2">
            <div>
              &copy; 2026 KrishiRakshak &mdash; Built with Open-Meteo, SoilGrids 2.0 &amp; CACP.
            </div>
            <div className="flex items-center space-x-4">
              <span>Zero-Tracking Privacy</span>
              <span>&bull;</span>
              <span>Free Public Agronomy</span>
            </div>
          </div>

        </div>
      </footer>

    </div>
  );
}
