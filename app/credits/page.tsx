import type { Metadata } from "next";
import { Nav } from "@/components/nav/Nav";
import { Space } from "@/components/space/Space";
import photos from "@/lib/photo-credits.json";

export const metadata: Metadata = {
  title: "Photo credits",
  description: "Credits for the Wikimedia Commons photographs shown in the CivicTrack screenshots.",
  alternates: { canonical: "/credits" },
};

type Credit = { title: string; author: string; license: string; licenseUrl?: string; source: string };

export default function Credits() {
  return (
    <>
      <Space />
      <Nav home={false} />
      <main id="main" className="wrap pt-36 pb-28">
        <h1 className="section-title">Photo credits</h1>
        <p className="mt-6 max-w-2xl text-muted">
          CivicTrack is a demo. The street photographs in its screenshots come from Wikimedia Commons, cropped to fit the
          app. The complaints written around them are samples.
        </p>
        <ul className="mt-14 border-t border-line">
          {Object.entries(photos as Record<string, Credit>).map(([key, photo]) => (
            <li key={key} className="grid gap-x-8 gap-y-1 border-b border-line py-5 md:grid-cols-[1fr_16rem_9rem]">
              <a href={photo.source} className="link inline-flex min-h-11 items-center wrap-anywhere">
                {photo.title}
              </a>
              <span className="flex items-center text-muted wrap-anywhere">{photo.author}</span>
              {photo.licenseUrl ? (
                <a href={photo.licenseUrl} className="link inline-flex min-h-11 items-center">
                  {photo.license}
                </a>
              ) : (
                <span className="flex items-center">{photo.license}</span>
              )}
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}
