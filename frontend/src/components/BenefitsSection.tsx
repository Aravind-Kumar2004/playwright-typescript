import type { ReactNode } from 'react'

type Benefit = {
  title: string
  description: string
  icon: ReactNode
}

const benefits: Benefit[] = [
  {
    title: 'A dependable partner',
    description:
      'Straightforward support for the people who keep every journey moving.',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="size-6">
        <path
          d="M12 3 19 6v5c0 4.5-2.9 8.2-7 10-4.1-1.8-7-5.5-7-10V6l7-3Z"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
        <path
          d="m9 12 2 2 4-4"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    title: 'For dealers and drivers',
    description:
      'A thoughtful battery range for trade partners and everyday motorists.',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="size-6">
        <path
          d="M3 7h11v11H3zM14 11h4l3 3v4h-7z"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
        <circle cx="7.5" cy="18" r="2" fill="white" stroke="currentColor" strokeWidth="1.7" />
        <circle cx="17.5" cy="18" r="2" fill="white" stroke="currentColor" strokeWidth="1.7" />
      </svg>
    ),
  },
  {
    title: 'Rooted in Pondicherry',
    description:
      'Locally based and focused on serving communities across Tamil Nadu.',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="size-6">
        <path
          d="M12 21s7-6 7-12a7 7 0 1 0-14 0c0 6 7 12 7 12Z"
          stroke="currentColor"
          strokeWidth="1.7"
        />
        <circle cx="12" cy="9" r="2.5" stroke="currentColor" strokeWidth="1.7" />
      </svg>
    ),
  },
]

export function BenefitsSection() {
  return (
    <section
      id="why-autovolt"
      aria-labelledby="benefits-heading"
      className="bg-white py-16 sm:py-20"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        <div className="max-w-2xl">
          <p className="text-xs font-extrabold tracking-[0.18em] text-[#c4512b] uppercase">
            The AutoVolt difference
          </p>
          <h2
            id="benefits-heading"
            className="mt-3 text-3xl font-extrabold tracking-[-0.045em] text-[#17283d] sm:text-4xl"
          >
            Powering the people who move us.
          </h2>
          <p className="mt-4 max-w-xl leading-7 text-slate-600">
            Quality batteries are just the beginning. We are here to make
            dependable power easier to find throughout the region.
          </p>
        </div>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {benefits.map((benefit) => (
            <article
              key={benefit.title}
              className="rounded-3xl border border-slate-200/80 bg-[#f8fafc] p-6 sm:p-7"
            >
              <span className="grid size-12 place-items-center rounded-2xl bg-orange-100 text-[#d75b32]">
                {benefit.icon}
              </span>
              <h3 className="mt-5 text-lg font-bold text-[#17283d]">
                {benefit.title}
              </h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                {benefit.description}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
