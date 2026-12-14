type ChapterReaderPage = {
  id: string;
  index: number;
  imageUrl: string;
};

type ChapterReaderProps = {
  pages: ChapterReaderPage[];
};

export default function ChapterReader({ pages }: ChapterReaderProps) {
  const sortedPages = [...pages].sort((a, b) => a.index - b.index);

  if (sortedPages.length === 0) {
    return (
      <div className="mx-auto max-w-3xl rounded-lg border border-border bg-surface p-8 text-center text-muted">
        This chapter has no pages yet.
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-1 bg-background">
      {sortedPages.map((page, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={page.id}
          src={page.imageUrl}
          alt={`Page ${page.index + 1}`}
          loading={i === 0 ? "eager" : "lazy"}
          className="w-full"
        />
      ))}
    </div>
  );
}
