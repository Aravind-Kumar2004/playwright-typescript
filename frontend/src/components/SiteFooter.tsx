import { Brand } from './Brand'

const currentYear = new Date().getFullYear()

export function SiteFooter() {
  return (
    <footer id="contact" className="bg-[#17283d] text-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-8 px-5 py-9 sm:px-8 md:flex-row md:items-center md:justify-between lg:px-10">
        <div>
          <Brand />
          <p className="mt-4 max-w-md text-sm leading-6 text-slate-300">
            Automobile Battery Sales &amp; Distribution, based in Pondicherry
            and serving Tamil Nadu.
          </p>
        </div>
        <div id="our-reach" className="text-sm text-slate-300">
          <p className="font-bold text-white">Our reach</p>
          <p className="mt-2">Pondicherry · Across Tamil Nadu</p>
        </div>
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto max-w-7xl px-5 py-4 text-xs text-slate-400 sm:px-8 lg:px-10">
          © {currentYear} AutoVolt. All rights reserved.
        </p>
      </div>
    </footer>
  )
}
