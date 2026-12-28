import Link from "next/link";
import { Space } from "@/components/space/Space";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <>
      <Space />
      <main id="main" className="wrap flex min-h-svh flex-col items-start justify-center gap-6">
        <h1 className="section-title">Nothing in this glass.</h1>
        <p className="max-w-md text-muted">That page doesn&apos;t exist, or it has moved.</p>
        <Link href="/" className="btn btn-primary">
          Back to the start
        </Link>
      </main>
    </>
  );
}
