import { prisma } from "@/lib/db";
import {
  createAnnouncementAction,
  deleteAnnouncementAction,
  updateAnnouncementAction,
} from "@/lib/actions/admin";
import AnnouncementForm from "@/app/admin/_components/announcement-form";
import ConfirmSubmitButton from "@/app/admin/_components/confirm-submit-button";

async function deleteAnnouncement(announcementId: string) {
  "use server";
  await deleteAnnouncementAction(announcementId);
}

export default async function AdminAnnouncementsPage() {
  const announcements = await prisma.announcement.findMany({
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="flex flex-col gap-10">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Announcements</h1>
        <p className="mt-1 text-sm text-muted">
          Shown on the homepage while active.
        </p>
      </div>

      <section className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-5">
        <h2 className="text-lg font-semibold text-foreground">New announcement</h2>
        <AnnouncementForm action={createAnnouncementAction} submitLabel="Post announcement" />
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold text-foreground">
          All announcements ({announcements.length})
        </h2>
        {announcements.length === 0 ? (
          <p className="text-sm text-muted">No announcements yet.</p>
        ) : (
          <ul className="flex flex-col gap-4">
            {announcements.map((announcement) => (
              <li
                key={announcement.id}
                className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-5"
              >
                <div className="flex items-center justify-between gap-4">
                  <span
                    className={`text-xs font-semibold uppercase tracking-wide ${
                      announcement.isActive ? "text-success" : "text-muted"
                    }`}
                  >
                    {announcement.isActive ? "Active" : "Inactive"}
                  </span>
                  <form action={deleteAnnouncement.bind(null, announcement.id)}>
                    <ConfirmSubmitButton
                      confirmMessage={`Delete announcement "${announcement.title}"?`}
                      className="text-xs font-medium text-danger hover:underline"
                    >
                      Delete
                    </ConfirmSubmitButton>
                  </form>
                </div>
                <AnnouncementForm
                  action={updateAnnouncementAction.bind(null, announcement.id)}
                  submitLabel="Save changes"
                  defaultValues={{
                    title: announcement.title,
                    body: announcement.body,
                    isActive: announcement.isActive,
                  }}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
