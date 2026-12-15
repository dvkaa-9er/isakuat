import Link from "next/link";
import { prisma } from "@/lib/db";
import { createTitleAction, deleteTitleAction } from "@/lib/actions/admin";
import TitleForm from "@/app/admin/_components/title-form";
import ConfirmSubmitButton from "@/app/admin/_components/confirm-submit-button";

async function deleteTitle(titleId: string) {
  "use server";
  await deleteTitleAction(titleId);
}

export default async function AdminTitlesPage() {
  const titles = await prisma.title.findMany({
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { chapters: true } } },
  });

  return (
    <div className="flex flex-col gap-10">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Titles</h1>
        <p className="mt-1 text-sm text-muted">Manage manga, manhwa, manhua and novel titles.</p>
      </div>

      <section className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-5">
        <h2 className="text-lg font-semibold text-foreground">Create title</h2>
        <TitleForm action={createTitleAction} submitLabel="Create title" redirectToCreatedTitle />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-foreground">All titles ({titles.length})</h2>
        {titles.length === 0 ? (
          <p className="text-sm text-muted">No titles yet.</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border bg-surface">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs uppercase tracking-wide text-muted">
                  <th className="px-4 py-3 font-medium">Name</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Chapters</th>
                  <th className="px-4 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {titles.map((title) => (
                  <tr key={title.id}>
                    <td className="px-4 py-3 text-foreground">
                      {title.name}
                      {title.isEditorsPick && (
                        <span className="ml-2 text-xs text-accent" title="Editor's Pick">
                          ★
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-muted">{title.type}</td>
                    <td className="px-4 py-3 text-muted">{title.status}</td>
                    <td className="px-4 py-3 text-muted">{title._count.chapters}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Link
                          href={`/admin/titles/${title.id}`}
                          className="text-xs font-medium text-accent hover:underline"
                        >
                          Edit
                        </Link>
                        <form action={deleteTitle.bind(null, title.id)}>
                          <ConfirmSubmitButton
                            confirmMessage={`Delete "${title.name}"? This will also delete all its chapters and pages.`}
                            className="text-xs font-medium text-danger hover:underline"
                          >
                            Delete
                          </ConfirmSubmitButton>
                        </form>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
