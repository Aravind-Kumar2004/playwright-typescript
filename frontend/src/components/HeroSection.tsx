export function HeroSection() {
  return (
    <section className="relative overflow-hidden">
      <div className="absolute -left-48 top-24 size-96 rounded-full bg-orange-100/70 blur-3xl" />
      <div className="mx-auto grid max-w-7xl items-center gap-14 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[1.02fr_0.98fr] lg:gap-16 lg:px-10 lg:py-24">
        <div className="relative z-10">
          <span className="inline-flex items-center gap-2 rounded-full border border-orange-200 bg-white/80 px-3.5 py-2 text-xs font-bold uppercase tracking-[0.13em] text-[#b94b25]">
            <span className="size-2 rounded-full bg-[#f16a3b]" />
            A reliable power partner
          </span>
          <h1 className="mt-7 max-w-2xl text-5xl leading-[1.06] font-extrabold tracking-[-0.055em] text-[#17283d] sm:text-6xl lg:text-[4.35rem]">
            Power for every journey.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-8 text-slate-600">
            <span className="font-semibold text-slate-800">
              Automobile Battery Sales &amp; Distribution
            </span>{' '}
            for customers and dealers across Tamil Nadu.
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <a
              href="#why-autovolt"
              className="inline-flex min-h-13 items-center justify-center gap-2 rounded-full bg-[#f16a3b] px-7 text-sm font-bold text-white shadow-lg shadow-orange-900/15 transition hover:-translate-y-0.5 hover:bg-[#dc592c] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#17283d]"
            >
              Discover AutoVolt
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                fill="none"
                className="size-4"
              >
                <path
                  d="M4.2 10h11.6m-4.8-4.8 4.8 4.8-4.8 4.8"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </a>
            <a
              href="#contact"
              className="inline-flex min-h-13 items-center justify-center rounded-full border border-slate-300 bg-white/80 px-7 text-sm font-bold text-[#17283d] transition hover:border-slate-400 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f16a3b]"
            >
              Talk to our team
            </a>
          </div>
          <div className="mt-10 flex flex-wrap items-center gap-x-7 gap-y-3 text-sm font-medium text-slate-600">
            <span className="inline-flex items-center gap-2">
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                fill="none"
                className="size-5 text-[#f16a3b]"
              >
                <path
                  d="M10 17s6-5.1 6-10a6 6 0 1 0-12 0c0 4.9 6 10 6 10Z"
                  stroke="currentColor"
                  strokeWidth="1.6"
                />
                <circle cx="10" cy="7" r="2" stroke="currentColor" strokeWidth="1.6" />
              </svg>
              Based in Pondicherry
            </span>
            <span className="inline-flex items-center gap-2">
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                fill="none"
                className="size-5 text-[#f16a3b]"
              >
                <path
                  d="M3 10h14m-5-5 5 5-5 5"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              Across Tamil Nadu
            </span>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-xl lg:ml-auto">
          <div className="absolute -right-4 -top-5 z-10 hidden rounded-2xl border border-white bg-white px-4 py-3 shadow-xl shadow-slate-900/10 sm:block">
            <p className="text-[0.65rem] font-bold tracking-[0.16em] text-slate-500 uppercase">
              Ready for the road
            </p>
            <p className="mt-1 text-sm font-extrabold text-[#17283d]">
              Dependable power
            </p>
          </div>
          <div className="relative min-h-[360px] overflow-hidden rounded-[2rem] bg-[#17283d] px-7 py-8 shadow-2xl shadow-slate-900/15 sm:min-h-[440px] sm:px-10 sm:py-10">
            <div className="absolute -right-28 -bottom-36 size-96 rounded-full border border-white/10" />
            <div className="absolute -right-12 -bottom-20 size-72 rounded-full border border-white/10" />
            <div className="absolute right-8 bottom-5 size-48 rounded-full bg-[#f16a3b]/20 blur-3xl" />
            <div className="relative z-10 flex items-start justify-between">
              <div>
                <p className="text-xs font-bold tracking-[0.2em] text-orange-200 uppercase">
                  AutoVolt select
                </p>
                <p className="mt-2 text-sm text-slate-300">
                  Built for everyday starts
                </p>
              </div>
              <span className="rounded-full border border-white/20 px-3 py-1 text-xs font-semibold text-slate-200">
                12V
              </span>
            </div>
            <div className="relative z-10 mt-9 flex justify-center">
              <svg
                aria-label="Illustration of an AutoVolt automobile battery"
                role="img"
                viewBox="0 0 420 300"
                className="w-full max-w-[410px]"
                fill="none"
              >
                <ellipse cx="211" cy="265" rx="157" ry="19" fill="#0C1928" />
                <path
                  d="M104 79c0-11 9-20 20-20h176c11 0 20 9 20 20v16H104V79Z"
                  fill="#D8E1E9"
                />
                <path
                  d="M91 96h242c13 0 23 10 23 23v117c0 14-11 25-25 25H93c-14 0-25-11-25-25V121c0-14 10-25 23-25Z"
                  fill="#F6F8FB"
                />
                <path
                  d="M102 113h220v105H102z"
                  fill="#17283D"
                />
                <path
                  d="M121 133h48v65h-48zM179 133h48v65h-48zM237 133h48v65h-48z"
                  fill="#243D57"
                />
                <path
                  d="m212 128-19 38h18l-3 28 23-41h-19l8-25Z"
                  fill="#F16A3B"
                />
                <path
                  d="M104 77h29v11h-29zm186 0h29v11h-29z"
                  fill="#AEBCC9"
                />
                <path
                  d="M112 73h12v17h-12zm186 0h12v17h-12z"
                  fill="#F16A3B"
                />
                <path d="M79 224h268v12c0 14-11 25-25 25H104c-14 0-25-11-25-25v-12Z" fill="#E5EBF0" />
                <path d="M111 107h202" stroke="#fff" strokeOpacity=".75" strokeWidth="2" />
              </svg>
            </div>
            <div className="relative z-10 mt-3 flex items-center justify-between border-t border-white/15 pt-5">
              <span className="text-sm font-semibold text-white">
                Confidence in every start
              </span>
              <span className="grid size-9 place-items-center rounded-full bg-[#f16a3b] text-white">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 20 20"
                  fill="none"
                  className="size-4"
                >
                  <path
                    d="m5 10 3.2 3.2L15.5 6"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
            </div>
          </div>
          <div className="absolute -bottom-5 -left-3 hidden rounded-2xl border border-slate-100 bg-white px-4 py-3 shadow-xl shadow-slate-900/10 sm:block">
            <p className="text-xs font-semibold text-slate-500">
              Proudly serving
            </p>
            <p className="mt-0.5 text-sm font-extrabold text-[#17283d]">
              Tamil Nadu
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
