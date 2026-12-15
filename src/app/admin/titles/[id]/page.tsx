import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import {
  deleteChapterAction,
  updateTitleAction,
} from "@/lib/actions/admin";
import TitleForm from "@/app/admin/_components/title-form";
import CreateChapterForm from "@/app/admin/_components/create-chapter-form";
import AddPagesForm from "@/app/admin/_components/add-pages-form";
import ConfirmSubmitButton from "@/app/admin/_components/confirm-submit-button";

type AdminTitleDetailPageProps = {
  params: Promise<{ id: string }>;
};

async function deleteChapter(chapterId: string, titleId: string) {
  "use server";
  await deleteChapterAction(chapterId, titleId);
}

export default async function AdminTitleDetailPage({ params }: AdminTitleDetailPageProps) {
  const { id } = await params;

  // The create-title form redirects using the new title's slug, so accept either
  // the title's id or its slug in this route segment.
  const title = await prisma.title.findFirst({
    where: { OR: [{ id }, { slug: id }] },
    include: {
      genres: { include: { genre: true } },
      chapters: {
        orderBy: { number: "asc" },
        include: { _count: { select: { pages: true } } },
      },
    },
  });

  if (!title) {
    notFound();
  }

  const genresValue = title.genres.map(({ genre }) => genre.name).join(", ");

  return (
    <div className="flex flex-col gap-10">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">{title.name}</h1>
          <p className="mt-1 text-sm text-muted">
            <Link href={`/titles/${title.slug}`} className="text-accent hover:underline">
              View on site
            </Link>
          </p>
        </div>
        <Link
          href="/admin/titles"
          className="text-sm font-medium text-muted hover:text-foreground hover:underline"
        >
          Back to titles
        </Link>
      </div>

      <section className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-5">
        <h2 className="text-lg font-semibold text-foreground">Edit title</h2>
        <TitleForm
          action={updateTitleAction.bind(null, title.id)}
          submitLabel="Save changes"
          defaultValues={{
            name: title.name,
            description: title.description,
            type: title.type,
            status: title.status,
            coverUrl: title.coverUrl,
            genres: genresValue,
            isEditorsPick: title.isEditorsPick,
          }}
        />
      </section>

      <section id="chapters" className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-5">
        <h2 className="text-lg font-semibold text-foreground">Create chapter</h2>
        <CreateChapterForm titleId={title.id} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-foreground">
          Chapters ({title.chapters.length})
        </h2>
        {title.chapters.length === 0 ? (
          <p className="text-sm text-muted">No chapters yet.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {title.chapters.map((chapter) => (
              <li
                key={chapter.id}
                className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-foreground">
                      Chapter {chapter.number}
                      {chapter.name ? ` — ${chapter.name}` : ""}
                    </span>
                    {chapter.isPremium && (
                      <span className="rounded bg-surface-raised px-2 py-0.5 text-xs font-medium uppercase tracking-wide text-accent">
                        Premium
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-muted">
                    {chapter._count.pages} page{chapter._count.pages === 1 ? "" : "s"}
                  </span>
                  <Link
                    href={`/titles/${title.slug}/chapter/${chapter.number}`}
                    className="text-xs text-accent hover:underline"
                  >
                    View on site
                  </Link>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <AddPagesForm chapterId={chapter.id} />
                  <form action={deleteChapter.bind(null, chapter.id, title.id)}>
                    <ConfirmSubmitButton
                      confirmMessage={`Delete chapter ${chapter.number}? This will also delete its pages.`}
                      className="text-xs font-medium text-danger hover:underline"
                    >
                      Delete chapter
                    </ConfirmSubmitButton>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
