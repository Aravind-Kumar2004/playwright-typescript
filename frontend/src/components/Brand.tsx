import { Link } from 'react-router-dom'

export function Brand() {
  return (
    <Link
      to="/"
      aria-label="AutoVolt home"
      className="inline-flex items-center gap-3"
    >
      <span className="grid size-11 place-items-center rounded-2xl bg-[#f16a3b] text-white shadow-lg shadow-orange-900/10">
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          className="size-6"
        >
          <path
            d="M13.2 2.8 5.8 13h5.1l-.5 8.2L18.2 11h-5.1l.1-8.2Z"
            fill="currentColor"
          />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span className="text-[1.4rem] font-extrabold tracking-[-0.06em] text-[#17283d]">
          Auto<span className="text-[#f16a3b]">Volt</span>
        </span>
        <span className="mt-1.5 text-[0.58rem] font-bold tracking-[0.2em] text-slate-500">
          POWERING EVERY JOURNEY
        </span>
      </span>
    </Link>
  )
}
