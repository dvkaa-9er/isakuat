import { getTitleReviews } from "@/lib/actions/ratings";

export default async function ReviewsList({ titleId }: { titleId: string }) {
  const reviews = await getTitleReviews(titleId);

  if (reviews.length === 0) return null;

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold text-foreground">
        Reviews <span className="text-muted">({reviews.length})</span>
      </h2>
      <ul className="flex flex-col gap-3">
        {reviews.map((rating) => (
          <li
            key={`${rating.userId}-${rating.titleId}`}
            className="rounded-md border border-border bg-surface p-3"
          >
            <div className="flex items-center gap-2">
              {rating.user.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={rating.user.avatarUrl}
                  alt={rating.user.username}
                  className="h-6 w-6 rounded-full object-cover"
                />
              ) : (
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-surface-raised text-[10px] text-muted">
                  {rating.user.username.slice(0, 1).toUpperCase()}
                </div>
              )}
              <span className="text-sm font-medium text-foreground">{rating.user.username}</span>
              <span className="rounded bg-surface-raised px-1.5 py-0.5 text-[11px] font-semibold text-accent">
                ★ {rating.score}
              </span>
              {rating.user.role === "ADMIN" && (
                <span className="rounded bg-primary/20 px-1.5 py-0.5 text-[10px] font-medium uppercase text-primary">
                  Admin
                </span>
              )}
              <span className="text-xs text-muted">
                {new Date(rating.createdAt).toLocaleDateString()}
              </span>
            </div>
            <p className="mt-2 whitespace-pre-wrap text-sm text-foreground">{rating.review}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
