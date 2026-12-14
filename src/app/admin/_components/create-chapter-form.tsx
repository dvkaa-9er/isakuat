"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { createChapterAction } from "@/lib/actions/admin";

type CreateChapterFormProps = {
  titleId: string;
};

export default function CreateChapterForm({ titleId }: CreateChapterFormProps) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);
    const formData = new FormData(event.currentTarget);
    try {
      const result = await createChapterAction(formData);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      formRef.current?.reset();
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="flex flex-col gap-4">
      {error && (
        <p className="rounded border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
          {error}
        </p>
      )}

      <input type="hidden" name="titleId" value={titleId} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <label htmlFor="number" className="text-sm font-medium text-foreground">
            Chapter number
          </label>
          <input
            id="number"
            name="number"
            type="number"
            step="any"
            required
            className="rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="name" className="text-sm font-medium text-foreground">
            Chapter name (optional)
          </label>
          <input
            id="name"
            name="name"
            type="text"
            maxLength={200}
            className="rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
          />
        </div>
      </div>

      <label className="flex items-center gap-2 text-sm text-foreground">
        <input type="checkbox" name="isPremium" className="h-4 w-4" />
        Premium chapter
      </label>

      <div className="flex flex-col gap-1">
        <label htmlFor="pages" className="text-sm font-medium text-foreground">
          Page images
        </label>
        <input
          id="pages"
          name="pages"
          type="file"
          multiple
          accept="image/*"
          className="text-sm text-muted file:mr-3 file:rounded-md file:border-0 file:bg-surface-raised file:px-3 file:py-2 file:text-sm file:text-foreground"
        />
      </div>

      <button
        type="submit"
        disabled={pending}
        className="self-start rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
      >
        {pending ? "Creating..." : "Create chapter"}
      </button>
    </form>
  );
}
