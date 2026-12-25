import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { CalendarDoor } from '#/components/community/CalendarDoor'
import { CommunityDocument } from '#/components/community/CommunityDocument'
import {
  readSelection,
  selectionSearch,
} from '#/components/community/community-tabs'
import { loadPublishedPage } from '#/lib/content-api'

export const Route = createFileRoute('/community')({
  loader: async () => {
    const [page, events] = await Promise.all([
      loadPublishedPage('community'),
      loadPublishedPage('events'),
    ])
    // The moment is read once, so the server and the browser list the same gatherings.
    return { content: page.content, events: events.content, now: Date.now() }
  },
  // A tab is a new address on the same page: do not ask the back end again for each one.
  staleTime: 60_000,
  head: ({ loaderData }) => ({
    meta: [
      { title: `${loaderData?.content.title ?? 'Community'} - ORG` },
      { name: 'description', content: loaderData?.content.subtitle },
    ],
  }),
  component: CommunityRoute,
})

function CommunityRoute() {
  const { content, events, now } = Route.useLoaderData()
  const selection = readSelection(Route.useMatch().search)
  const navigate = useNavigate()

  return (
    <CommunityDocument
      page={content}
      events={events}
      now={now}
      selection={selection}
      notice={<CalendarDoor />}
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
