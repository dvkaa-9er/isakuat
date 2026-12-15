"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { ActionResult } from "@/lib/actions/auth";

type TitleActionResult = ActionResult & { slug?: string };

type TitleFormProps = {
  action: (formData: FormData) => Promise<TitleActionResult>;
  submitLabel: string;
  defaultValues?: {
    name?: string;
    description?: string;
    type?: string;
    status?: string;
    coverUrl?: string | null;
    genres?: string;
    isEditorsPick?: boolean;
  };
  /**
   * When true, a successful submit with a returned `slug` navigates to that
   * title's edit page. Plain functions can't be passed from a Server
   * Component into this Client Component, so this is a boolean flag instead
   * of a callback — the redirect target is computed here, not by the caller.
   */
  redirectToCreatedTitle?: boolean;
};

const TITLE_TYPES = ["MANGA", "MANHWA", "MANHUA", "NOVEL"] as const;
const TITLE_STATUSES = ["ONGOING", "COMPLETED", "HIATUS", "DROPPED"] as const;

export default function TitleForm({
  action,
  submitLabel,
  defaultValues,
  redirectToCreatedTitle,
}: TitleFormProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);
    const formData = new FormData(event.currentTarget);
    try {
      const result = await action(formData);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      const destination = redirectToCreatedTitle && result.slug ? `/admin/titles/${result.slug}` : null;
      if (destination) {
        router.push(destination);
      } else {
        router.refresh();
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      {error && (
        <p className="rounded border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
          {error}
        </p>
      )}

      <div className="flex flex-col gap-1">
        <label htmlFor="name" className="text-sm font-medium text-foreground">
          Name
        </label>
        <input
          id="name"
          name="name"
          type="text"
          required
          maxLength={200}
          defaultValue={defaultValues?.name}
          className="rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
        />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="description" className="text-sm font-medium text-foreground">
          Description
        </label>
        <textarea
          id="description"
          name="description"
          required
          rows={4}
          maxLength={5000}
          defaultValue={defaultValues?.description}
          className="rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <label htmlFor="type" className="text-sm font-medium text-foreground">
            Type
          </label>
          <select
            id="type"
            name="type"
            defaultValue={defaultValues?.type ?? "MANGA"}
            className="rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
          >
            {TITLE_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="status" className="text-sm font-medium text-foreground">
            Status
          </label>
          <select
            id="status"
            name="status"
            defaultValue={defaultValues?.status ?? "ONGOING"}
            className="rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
          >
            {TITLE_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="coverUrl" className="text-sm font-medium text-foreground">
          Cover image URL
        </label>
        <input
          id="coverUrl"
          name="coverUrl"
          type="text"
          maxLength={500}
          placeholder="https://..."
          defaultValue={defaultValues?.coverUrl ?? ""}
          className="rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
        />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="genres" className="text-sm font-medium text-foreground">
          Genres (comma-separated)
        </label>
        <input
          id="genres"
          name="genres"
          type="text"
          placeholder="Action, Fantasy"
          defaultValue={defaultValues?.genres ?? ""}
          className="rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
        />
      </div>

      <label className="flex items-center gap-2 text-sm font-medium text-foreground">
        <input
          type="checkbox"
          name="isEditorsPick"
          defaultChecked={defaultValues?.isEditorsPick ?? false}
          className="h-4 w-4 rounded border-border"
        />
        Editor&apos;s Pick (featured on the homepage)
      </label>

      <button
        type="submit"
        disabled={pending}
        className="self-start rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
      >
        {pending ? "Saving..." : submitLabel}
      </button>
    </form>
  );
}
