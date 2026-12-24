import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="text-sm font-medium">Page not found</h1>
      <Link className="text-sm text-muted-foreground underline" href="/">
        Back to Panah
      </Link>
    </main>
  );
}
