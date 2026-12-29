import { HeadContent, Scripts, createRootRoute } from '@tanstack/react-router'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import { TanStackDevtools } from '@tanstack/react-devtools'
import '@fontsource/barlow-condensed/400.css'
import '@fontsource/barlow-condensed/600.css'
import '@fontsource/ibm-plex-mono/400.css'

import appCss from '../styles.css?url'
import { Arrival } from '#/components/arrival/Arrival'
import { SchemeSwitch } from '#/components/blotter/SchemeSwitch'
import { SCHEME_SCRIPT } from '#/components/blotter/scheme'
import { SearchOverlay } from '#/components/SearchOverlay'
import { TestSiteBanner } from '#/components/TestSiteBanner'
import { PowerMode } from '#/components/mode/PowerMode'
import { MemberProfileSync } from '#/components/shop/MemberProfileSync'
import { OrgAuthProvider } from '#/lib/auth'
import { CartProvider } from '#/lib/cart'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      {
        charSet: 'utf-8',
      },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1',
      },
      {
        title: 'ORG',
      },
    ],
    links: [
      {
        rel: 'stylesheet',
        href: appCss,
      },
      // ORG's own icons: the tab, a phone's home screen, and Android's manifest
      {
        rel: 'icon',
        href: '/favicon.ico',
        sizes: '48x48',
      },
      {
        rel: 'apple-touch-icon',
        href: '/apple-touch-icon.png',
        sizes: '180x180',
      },
      {
        rel: 'manifest',
        href: '/manifest.json',
      },
    ],
  }),
  shellComponent: RootDocument,
})

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCHEME_SCRIPT }} />
        <HeadContent />
      </head>
      <body>
        <OrgAuthProvider>
          <CartProvider>
            <MemberProfileSync />
            <TestSiteBanner />
            {children}
            <Arrival />
            <SchemeSwitch />
            <SearchOverlay />
          </CartProvider>
        </OrgAuthProvider>
        <PowerMode />
        <TanStackDevtools
          config={{
            position: 'bottom-right',
          }}
          plugins={[
            {
              name: 'Tanstack Router',
              render: <TanStackRouterDevtoolsPanel />,
            },
          ]}
        />
        <Scripts />
      </body>
    </html>
  )
}
