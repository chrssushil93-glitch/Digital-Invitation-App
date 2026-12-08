import { designs } from "@/lib/designs";
import { artFiles, artSvg, tplId } from "@/lib/doc";

// Each template's artwork as plain SVG files, drawn once at build time and cached by browsers for good
// (cards ask for them with the deploy's version, see artUrl in lib/doc.ts).
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return designs.flatMap((d) => (d.doc ? artFiles(d.doc).map((file) => ({ id: tplId(d.n), file })) : []));
}

export function GET(_req: Request, { params }: { params: { id: string; file: string } }) {
  const d = designs.find((x) => x.doc && tplId(x.n) === params.id);
  const svg = d?.doc ? artSvg(d.doc, params.file) : "";
  if (!svg) return new Response("Not found", { status: 404 });
  return new Response(svg, {
    headers: { "Content-Type": "image/svg+xml; charset=utf-8", "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
