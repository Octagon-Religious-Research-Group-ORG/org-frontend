import { useEffect, useState } from 'react'
import { Link, useLocation } from '@tanstack/react-router'
import { X, Search, UserPlus } from 'lucide-react'
import { BlotterPerforations } from '#/components/BlotterPerforations'
import { SchemeSwitch } from '#/components/blotter/SchemeSwitch'
import { GRID_ORDER } from '#/lib/sections'
import aboutImg from '#/assets/about.webp'
import beliefsImg from '#/assets/beliefs.webp'
import communityImg from '#/assets/community.webp'
import donationsImg from '#/assets/gifts_donations.webp'
import futureImg from '#/assets/future_ideas.webp'
import homeRainbowImg from '#/assets/home_rainbow.jpeg'
import infrastructureImg from '#/assets/infrastructure.webp'
import legalImg from '#/assets/legal.webp'
import researchImg from '#/assets/research.webp'

const LABELS: Record<string, string> = {
  about: 'About',
  community: 'Members Community',
  beliefs: 'Beliefs',
  infrastructure: 'Infrastructure',
  home: 'ORG',
  research: 'Research',
  legal: 'Legal',
  future: 'Future',
  donations: 'GIFTS AND CONTRIBUTIONS',
}

const IMAGES: Record<string, string> = {
  about: aboutImg,
  community: communityImg,
  beliefs: beliefsImg,
  infrastructure: infrastructureImg,
  research: researchImg,
  legal: legalImg,
  future: futureImg,
  donations: donationsImg,
}

function NavSquare({
  item,
  active,
  compact,
  onNavigate,
}: {
  item: (typeof GRID_ORDER)[number]
  active: boolean
  compact?: boolean
  onNavigate?: () => void
}) {
  const isHome = item.id === 'home'
  const img = isHome ? homeRainbowImg : (IMAGES[item.id] ?? null)

  return (
    <div className="relative w-full">
      <Link
        to={item.href}
        onClick={onNavigate}
        title={item.label}
        aria-label={item.label}
        className="group block w-full no-underline transition-all duration-300"
      >
        <div
          className={`relative aspect-square w-full overflow-hidden transition-all duration-300 ${
            active
              ? 'border-solid border-[var(--nav-on)] bg-[var(--nav-on)]'
              : 'bg-[var(--paper)] hover:border-solid hover:border-[var(--ink-violet)]'
          }`}
        >
          {img ? (
            <span
              aria-hidden
              className={`absolute inset-0 bg-cover bg-center ${isHome ? 'animate-[v2-rotate_28s_linear_infinite]' : ''} transition-opacity duration-300 opacity-[var(--nav-art)] group-hover:opacity-[var(--nav-art-on)]`}
              style={{ backgroundImage: `url(${img})` }}
            />
          ) : null}
          <span
            aria-hidden
            className={`pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100 ${
              active ? 'opacity-0' : ''
            }`}
            style={{
              background:
                'linear-gradient(135deg, rgba(212,162,74,0.22), transparent 38%, rgba(120,174,162,0.12))',
            }}
          />

          <span
            className={`pointer-events-none absolute right-0 bottom-0 left-0 z-10 pt-1.5 pb-1.5 text-center leading-none tracking-[0.04em] uppercase ${
              compact
                ? 'text-[10px] font-semibold'
                : 'text-[clamp(7px,calc(1vw-2px),11px)] font-bold'
            } ${
              active
                ? 'bg-[var(--nav-on)] text-[var(--nav-on-ink)]'
                : 'bg-[var(--nav-label)] text-[var(--ink)]'
            }`}
          >
            {LABELS[item.id] ?? item.label}
          </span>
        </div>
      </Link>

      {isHome ? (
        <>
          <Link
            to="/join"
            onClick={onNavigate}
            aria-label="Join the ORG or access member portal"
            title="Join or sign in as a member"
            className="absolute top-1 left-1 z-20 grid h-4 w-4 place-items-center border border-[var(--rule-strong)] bg-[var(--paper)] text-[var(--ink-violet)] transition-colors hover:border-[var(--ink-violet)] hover:text-[var(--ink)]"
          >
            <UserPlus size={10} />
          </Link>

          <button
            type="button"
            onClick={() => {
              onNavigate?.()
              window.dispatchEvent(new CustomEvent('org:open-search'))
            }}
            aria-label="Search the archive"
            title="Search the ORG archive (⌘K)"
            className="absolute top-1 right-1 z-20 grid h-4 w-4 place-items-center border border-[var(--rule-strong)] bg-[var(--paper)] text-[var(--ink-violet)] transition-colors hover:border-[var(--ink-violet)] hover:text-[var(--ink)]"
          >
            <Search size={10} />
          </button>
        </>
      ) : null}
    </div>
  )
}

export function SiteNav() {
  const location = useLocation()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    setOpen(false)
  }, [location.pathname])

  return (
    <>
      <header className="fixed inset-x-0 top-[var(--test-banner-height,0px)] z-50 bg-[var(--nav)] backdrop-blur-md">
        <div className="mx-auto hidden max-w-[1180px] px-[clamp(14px,3vw,32px)] py-4 md:block md:max-[1251px]:pr-[76px] relative">
          <nav aria-label="Primary" className="relative grid grid-cols-9 gap-0">
            {/* Blotter-sheet perforations, same as the home page sheet. */}
            <BlotterPerforations cols={9} rows={1} tabsPerCell={3} seamWidth={2} />
            {GRID_ORDER.map((item) => (
              <NavSquare
                key={item.id}
                item={item}
                active={
                  item.href === '/'
                    ? location.pathname === '/'
                    : location.pathname === item.href ||
                      location.pathname.startsWith(`${item.href}/`)
                }
              />
            ))}
          </nav>
        </div>

        <div className="hidden md:block">
          <SchemeSwitch inNav />
        </div>

        <div className="flex h-16 items-center justify-between px-4 md:hidden">
          <Link
            to="/"
            className="inline-flex items-center text-[11px] uppercase tracking-[0.34em] text-[var(--ink)] no-underline"
            aria-label="ORG home"
          >
            ORG
          </Link>

          <div className="flex items-center gap-2">
            <SchemeSwitch inNav />
            <button
              type="button"
              aria-label={open ? 'Close navigation' : 'Open navigation'}
              aria-expanded={open}
              onClick={() => setOpen((value) => !value)}
              className="grid h-10 w-10 place-items-center bg-[var(--paper)] text-[var(--ink)]"
            >
              {open ? (
                <X size={18} />
              ) : (
                <span
                  aria-hidden
                  className="h-full w-full bg-cover bg-center animate-[v2-rotate_28s_linear_infinite]"
                  style={{ backgroundImage: `url(${homeRainbowImg})` }}
                />
              )}
            </button>
          </div>
        </div>
      </header>

      {open ? (
        <div className="fixed inset-0 z-40 bg-[var(--nav)] px-4 pb-8 pt-[calc(6rem+var(--test-banner-height,0px))] backdrop-blur-md md:hidden">
          <nav aria-label="Primary mobile" className="relative mx-auto max-w-[420px] grid grid-cols-3 gap-0">
            {/* Blotter-sheet perforations for the mobile 3x3 menu. */}
            <BlotterPerforations cols={3} rows={3} tabsPerCell={3} />
            {GRID_ORDER.map((item) => (
              <NavSquare
                key={item.id}
                item={item}
                active={
                  item.href === '/'
                    ? location.pathname === '/'
                    : location.pathname === item.href ||
                      location.pathname.startsWith(`${item.href}/`)
                }
                compact
                onNavigate={() => setOpen(false)}
              />
            ))}
          </nav>
        </div>
      ) : null}
    </>
  )
}
