import { BenefitsSection } from '../components/BenefitsSection'
import { HeroSection } from '../components/HeroSection'
import { SiteFooter } from '../components/SiteFooter'
import { SiteHeader } from '../components/SiteHeader'

export function HomePage() {
  return (
    <div className="min-h-screen overflow-hidden">
      <SiteHeader />
      <main>
        <HeroSection />
        <BenefitsSection />
      </main>
      <SiteFooter />
    </div>
  )
}
