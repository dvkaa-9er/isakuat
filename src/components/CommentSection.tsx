import Link from "next/link";
import { addCommentAction, deleteCommentAction, getCommentsForTitle } from "@/lib/actions/comments";

type CommentSectionProps = {
  titleId: string;
  titleSlug: string;
  chapterId?: string;
  currentUserId?: string;
  isLoggedIn: boolean;
};

export default async function CommentSection({
  titleId,
  titleSlug,
  chapterId,
  currentUserId,
  isLoggedIn,
}: CommentSectionProps) {
  const comments = await getCommentsForTitle(titleId);

  async function submitComment(formData: FormData) {
    "use server";
    await addCommentAction(formData);
  }

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold text-foreground">
        Comments {comments.length > 0 && <span className="text-muted">({comments.length})</span>}
      </h2>

      {isLoggedIn ? (
        <form action={submitComment} className="flex flex-col gap-2">
          <input type="hidden" name="titleId" value={titleId} />
          {chapterId && <input type="hidden" name="chapterId" value={chapterId} />}
          <textarea
            name="body"
            required
            maxLength={2000}
            rows={3}
            placeholder="Share your thoughts..."
            className="w-full resize-y rounded-md border border-border bg-surface px-3 py-2 text-sm text-foreground placeholder:text-muted focus:border-primary focus:outline-none"
          />
          <button
            type="submit"
            className="self-start rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
          >
            Post comment
          </button>
        </form>
      ) : (
        <p className="text-sm text-muted">
          <Link href="/login" className="text-primary hover:underline">
            Log in
          </Link>{" "}
          to comment.
        </p>
      )}

      <ul className="flex flex-col gap-3">
        {comments.length === 0 && (
          <li className="text-sm text-muted">No comments yet. Be the first to say something.</li>
        )}
        {comments.map((comment) => {
          async function removeComment() {
            "use server";
            await deleteCommentAction(comment.id, titleSlug);
          }

          return (
            <li key={comment.id} className="rounded-md border border-border bg-surface p-3">
              <div className="flex items-center gap-2">
                {comment.user.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={comment.user.avatarUrl}
                    alt={comment.user.username}
                    className="h-6 w-6 rounded-full object-cover"
                  />
                ) : (
                  <div className="flex h-6 w-6 items-center justify-center rounded-full bg-surface-raised text-[10px] text-muted">
                    {comment.user.username.slice(0, 1).toUpperCase()}
                  </div>
                )}
                <span className="text-sm font-medium text-foreground">{comment.user.username}</span>
                {comment.user.role === "ADMIN" && (
                  <span className="rounded bg-primary/20 px-1.5 py-0.5 text-[10px] font-medium uppercase text-primary">
                    Admin
                  </span>
                )}
                <span className="text-xs text-muted">
                  {new Date(comment.createdAt).toLocaleDateString()}
                </span>
              </div>

              {comment.parentId && (
                <p className="mt-1 text-xs italic text-muted">Replying to another comment</p>
              )}
              {comment.chapterId && !chapterId && (
                <p className="mt-1 text-xs text-muted">On a chapter</p>
              )}

              <p className="mt-2 whitespace-pre-wrap text-sm text-foreground">{comment.body}</p>

              {currentUserId === comment.userId && (
                <form action={removeComment} className="mt-2">
                  <button
                    type="submit"
                    className="text-xs text-danger transition-opacity hover:opacity-80"
                  >
                    Delete
                  </button>
                </form>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
