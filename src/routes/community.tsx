import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { CalendarDoor } from '#/components/community/CalendarDoor'
import { CommunityDocument } from '#/components/community/CommunityDocument'
import {
  readSelection,
  selectionSearch,
} from '#/components/community/community-tabs'
import { CommunityPanels } from '#/components/members/CommunityPanels'
import { MembersEntry } from '#/components/members/MembersEntry'
import { PageReactions } from '#/components/members/OrgPageReactions'
import { loadPublishedPage } from '#/lib/content-api'

export const Route = createFileRoute('/community')({
  loader: async () => {
    const [page, events] = await Promise.all([
      loadPublishedPage('community'),
      loadPublishedPage('events'),
    ])
    // The moment is read once, so the server and the browser list the same gatherings.
    return { page, events: events.content, now: Date.now() }
  },
  // A tab is a new address on the same page: do not ask the back end again for each one.
  staleTime: 60_000,
  head: ({ loaderData }) => ({
    meta: [
      { title: 'Members Community - ORG' },
      { name: 'description', content: loaderData?.page.content.subtitle },
    ],
  }),
  component: CommunityRoute,
})

/**
 * The Members Community (owner, D09): the community page's content opens
 * after the visitor logs in, signs up, or enters as a guest.
 */
function CommunityRoute() {
  const { page, events, now } = Route.useLoaderData()
  const selection = readSelection(Route.useMatch().search)
  const navigate = useNavigate()

  return (
    <CommunityDocument
      page={{ ...page.content, title: 'Members Community' }}
      events={events}
      now={now}
      selection={selection}
      notice={<CalendarDoor />}
      // Not an access control: this content goes to everyone and the gate only
      // hides it. The directory inside asks the server, which decides.
      gate={(tabs) => (
        <MembersEntry>
          {tabs}
          <PageReactions page={page} title="Members Community" />
          <CommunityPanels />
        </MembersEntry>
      )}
      onSelect={(next) =>
        void navigate({
          to: '/community',
          search: selectionSearch(next),
          resetScroll: false,
        })
      }
    />
  )
}
