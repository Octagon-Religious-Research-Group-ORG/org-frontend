import type { WebsitePageContent } from '#/lib/content-types'
import { AboutContentEditor } from './content-editor/AboutContentEditor'
import { EventsContentEditor } from './content-editor/EventsContentEditor'
import { ReferenceContentEditor } from './content-editor/ReferenceContentEditor'

export function WebsiteContentForm({
  content,
  onChange,
}: {
  content: WebsitePageContent
  onChange: (content: WebsitePageContent) => void
}) {
  if (content.kind === 'events') {
    return <EventsContentEditor content={content} onChange={onChange} />
  }
  return content.kind === 'reference' ? (
    <ReferenceContentEditor content={content} onChange={onChange} />
  ) : (
    <AboutContentEditor content={content} onChange={onChange} />
  )
}
