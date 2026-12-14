"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { addPagesToChapterAction } from "@/lib/actions/admin";

type AddPagesFormProps = {
  chapterId: string;
};

export default function AddPagesForm({ chapterId }: AddPagesFormProps) {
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
      const result = await addPagesToChapterAction(chapterId, formData);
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
    <form ref={formRef} onSubmit={handleSubmit} className="flex flex-wrap items-center gap-2">
      <input
        name="pages"
        type="file"
        multiple
        accept="image/*"
        className="text-xs text-muted file:mr-2 file:rounded file:border-0 file:bg-surface-raised file:px-2 file:py-1 file:text-xs file:text-foreground"
      />
      <button
        type="submit"
        disabled={pending}
        className="rounded border border-border px-2 py-1 text-xs font-medium text-foreground transition-colors hover:bg-surface-raised disabled:opacity-50"
      >
        {pending ? "Uploading..." : "Add pages"}
      </button>
      {error && <span className="text-xs text-danger">{error}</span>}
    </form>
  );
}
