// Draws /terms and /privacy from their text files (lib/legalText.ts) in the
// shared legal page design (legal.tsx).
import type { ReactNode } from "react";
import { K } from "@/components/kya";
import { LegalHeading, LegalLink, LegalMail, LegalPage, LegalStrong, LegalUpdated } from "@/components/legal";
import { LEGAL_LIVE_DAY, legalDay, parseLegal, type LegalBlock, type LegalInline } from "@/lib/legalText";

function Inline({ content }: { content: LegalInline[] }) {
  return content.map((part, i): ReactNode =>
    part.bold ? <LegalStrong key={i}>{part.text}</LegalStrong>
      : part.href?.endsWith("/delete-account") ? <LegalLink key={i} to="/delete-account">{part.text}</LegalLink>
      : part.href ? <LegalMail key={i} href={part.href}>{part.text}</LegalMail>
      : part.text);
}

/** One box per row, with each column's name above its text: nothing to scroll
 *  sideways on a phone. Still a real table to a screen reader. */
function Table({ columns, rows }: { columns: string[]; rows: string[][] }) {
  return (
    <table role="table" className="block w-full text-left">
      <thead role="rowgroup" className="sr-only">
        <tr role="row">{columns.map((c) => <th key={c} role="columnheader" scope="col">{c}</th>)}</tr>
      </thead>
      <tbody role="rowgroup" className="flex flex-col gap-3">
        {rows.map(([name, ...rest]) => (
          <tr key={name} role="row" className="block rounded-[16px] px-4 py-3.5" style={{ background: K.mist }}>
            <th role="rowheader" scope="row" className="block font-[700] leading-[1.35]" style={{ color: K.forest }}>{name}</th>
            {rest.map((cell, i) => (
              <td key={columns[i + 1]} role="cell" className="mt-2 block p-0">
                <span aria-hidden="true" className="block text-[13px] leading-[1.4]" style={{ color: K.quiet }}>{columns[i + 1]}</span>
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function draw(block: LegalBlock, i: number): ReactNode {
  switch (block.kind) {
    case "heading": return <LegalHeading key={i} id={block.id}>{block.text}</LegalHeading>;
    case "paragraph": return <p key={i}><Inline content={block.content} /></p>;
    case "list": return <ul key={i} className="list-disc space-y-1.5 pl-5">{block.items.map((item, n) => <li key={n}><Inline content={item} /></li>)}</ul>;
    case "table": return <Table key={i} columns={block.columns} rows={block.rows} />;
  }
}

/** The text itself stays in English: it's the governing wording, and a
 *  translation would need its own review. */
export function LegalTextPage({ title, source }: { title: string; source: string }) {
  return (
    <LegalPage title={title}>
      <LegalUpdated>Last updated {legalDay(LEGAL_LIVE_DAY)}</LegalUpdated>
      {parseLegal(source).map(draw)}
    </LegalPage>
  );
}
