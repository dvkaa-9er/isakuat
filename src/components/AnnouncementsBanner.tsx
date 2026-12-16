type AnnouncementItem = {
  id: string;
  title: string;
  body: string;
  createdAt: Date;
};

type AnnouncementsBannerProps = {
  announcements: AnnouncementItem[];
};

export default function AnnouncementsBanner({ announcements }: AnnouncementsBannerProps) {
  if (announcements.length === 0) return null;

  return (
    <section className="flex flex-col gap-3 rounded-lg border border-accent/30 bg-accent/5 p-4">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-accent">Announcements</h2>
      <ul className="flex flex-col gap-3">
        {announcements.map((announcement) => (
          <li key={announcement.id} className="flex flex-col gap-0.5">
            <p className="text-sm font-medium text-foreground">{announcement.title}</p>
            <p className="whitespace-pre-wrap text-sm text-muted">{announcement.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
