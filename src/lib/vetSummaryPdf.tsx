import { Document, Page, View, Text, StyleSheet, pdf } from "@react-pdf/renderer";

// The vet summary as a real PDF, made on the device (backlog 2.7). It exists
// for the iPhone and Android apps, where window.print() does nothing, so the
// page's "Save as PDF" hands this file to the share sheet instead.
//
// Loaded only when someone taps Save as PDF (the page imports it with a
// dynamic import()), so @react-pdf/renderer never goes in the main bundle.
// Everything it prints arrives already worded and translated in VetPdfData:
// this file has no i18n and no app imports, so the test can render it in Node.
//
// Brought back from commit 43fd077 and updated to today's vet summary: the
// same sections in the same order as the page (identity, weight, diet, meds,
// flagged checks, handling, then the weight log), and no emergency contacts or
// journal, which the page no longer has.

export type VetPdfFlaggedItem = { question: string; answer: string; concerning: boolean; note: string | null };
export type VetPdfFlaggedCheck = {
  date: string;
  /** The app-recorded triage level, worded ("Red"), and which color it is. */
  triage: string;
  triageTone: "red" | "yellow" | "green" | "other";
  /** "resolved Nov 2, 2026" or "unresolved". */
  status: string;
  resolved: boolean;
  items: VetPdfFlaggedItem[];
};

export type VetPdfData = {
  /** The PDF's own title, e.g. "Kiwi — vet summary". */
  title: string;
  name: string;
  species: string | null;
  /** "Generated Dec 1, 2026". */
  generatedLine: string;
  /** "LETTER" for US English, "A4" elsewhere. */
  pageSize: "LETTER" | "A4";
  /** Shown for an empty field, e.g. "None on file". */
  noneText: string;
  labels: {
    identity: string;
    weight: string;
    diet: string;
    meds: string;
    flagged: string;
    handling: string;
    noFlagged: string;
    seriousGroup: string;
    milderGroup: string;
    appendix: string;
    entries: string;
    colDate: string;
    colWeight: string;
  };
  /** [label, value]; a null value prints `empty` (or noneText) in italics. */
  identity: { label: string; value: string | null; empty?: string }[];
  weightText: string | null;
  dietText: string | null;
  meds: string | null;
  handling: string | null;
  flagged: { serious: VetPdfFlaggedCheck[]; milder: VetPdfFlaggedCheck[] };
  /** Newest first, as on the page. */
  weights: { when: string; grams: string; context: string | null }[];
};

// The app's colors (K in src/components/kya.tsx), copied as hex so this file
// imports nothing from the app; react-pdf can't read CSS variables anyway.
const C = {
  forest: "#1a3d2e",
  quiet: "#5f5e5a",
  line: "#e3ebe2",
  amberBg: "#f6e7c4",
  amberText: "#854f0b",
  red: "#a32d2d",
  redBg: "#f6dede",
  lime: "#cdeab0",
};

/** The built-in PDF fonts (Helvetica) only have Western European letters.
 *  Anything else (an emoji in a note, a name in another script) would print as
 *  a wrong glyph, so it's left out instead. Keeps the punctuation the summary
 *  uses: — – · ‘ ’ “ ” • … € */
export function pdfSafe(text: string): string {
  return text.replace(/[^\u0009\u000a -~ -ÿ–—·‘’“”•…€]/gu, "").replace(/ {2,}/g, " ");
}

const s = StyleSheet.create({
  page: { paddingTop: 40, paddingBottom: 54, paddingHorizontal: 44, fontSize: 10, color: C.forest, fontFamily: "Helvetica", lineHeight: 1.4 },
  title: { fontSize: 20, fontFamily: "Helvetica-Bold", lineHeight: 1.2 },
  species: { fontSize: 11, color: C.forest, marginTop: 4 },
  meta: { fontSize: 9, color: C.quiet, marginTop: 3 },
  headerRule: { borderBottomWidth: 1, borderBottomColor: C.line, marginTop: 10 },

  section: { marginTop: 16 },
  heading: { fontSize: 12.5, fontFamily: "Helvetica-Bold", color: C.forest },
  body: { marginTop: 4, fontSize: 10.5, color: C.forest },
  bold: { fontFamily: "Helvetica-Bold" },
  none: { marginTop: 4, fontSize: 10.5, color: C.quiet, fontStyle: "italic" },

  idGrid: { marginTop: 6, flexDirection: "row", flexWrap: "wrap" },
  idCell: { width: "50%", marginBottom: 7, paddingRight: 8 },
  idLabel: { fontSize: 8.5, color: C.quiet },
  idValue: { fontSize: 10.5, marginTop: 1, fontFamily: "Helvetica-Bold" },
  idEmpty: { fontSize: 10.5, marginTop: 1, color: C.quiet, fontStyle: "italic" },

  group: { marginTop: 6, fontSize: 9, fontFamily: "Helvetica-Bold" },
  check: { marginTop: 5, borderWidth: 0.75, borderColor: C.line, borderLeftWidth: 3, borderRadius: 4, padding: 7 },
  checkTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  checkDate: { fontSize: 10.5, fontFamily: "Helvetica-Bold" },
  checkRight: { flexDirection: "row", alignItems: "center" },
  chip: { fontSize: 8.5, fontFamily: "Helvetica-Bold", paddingHorizontal: 6, paddingVertical: 1.5, borderRadius: 8, marginRight: 5 },
  itemLine: { marginTop: 3, fontSize: 10 },
  itemNote: { fontSize: 9.5, color: C.quiet, fontStyle: "italic" },

  appendix: {},
  tHeader: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: C.forest, paddingBottom: 3, marginTop: 8 },
  tRow: { flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: C.line, paddingVertical: 2.5 },
  th: { fontSize: 9, color: C.quiet, fontFamily: "Helvetica-Bold" },
  colDate: { width: 150, paddingRight: 8 },
  colContext: { flex: 1, paddingRight: 8 },
  colWeight: { width: 64, textAlign: "right" },
  context: { fontSize: 9, color: C.quiet, paddingTop: 0.8 },

  footer: { position: "absolute", bottom: 22, left: 44, right: 44, fontSize: 8.5, color: C.quiet, textAlign: "center" },
});

const chipStyle = (tone: VetPdfFlaggedCheck["triageTone"]) =>
  tone === "red" ? { backgroundColor: C.redBg, color: C.red }
    : tone === "yellow" ? { backgroundColor: C.amberBg, color: C.amberText }
      : { backgroundColor: C.lime, color: C.forest };

/** "Label: detail" lines with the label in bold, like the page. */
function Lines({ text, none }: { text: string | null; none: string }) {
  if (!text) return <Text style={s.none}>{none}</Text>;
  return (
    <View>
      {text.split("\n").map((line, i) => {
        const m = line.match(/^([^:]{1,60}):\s*(.*)$/);
        return (
          <Text key={i} style={s.body}>
            {m ? <><Text style={s.bold}>{pdfSafe(m[1])}:</Text> {pdfSafe(m[2])}</> : pdfSafe(line)}
          </Text>
        );
      })}
    </View>
  );
}

function TextSection({ label, text, none }: { label: string; text: string | null; none: string }) {
  return (
    <View style={s.section} minPresenceAhead={40}>
      <Text style={s.heading}>{label}</Text>
      <Lines text={text} none={none} />
    </View>
  );
}

function Check({ c, serious }: { c: VetPdfFlaggedCheck; serious: boolean }) {
  return (
    <View style={[s.check, { borderLeftColor: serious ? C.red : C.line }]} wrap={false}>
      <View style={s.checkTop}>
        <Text style={s.checkDate}>{c.date}</Text>
        <View style={s.checkRight}>
          <Text style={[s.chip, chipStyle(c.triageTone)]}>{pdfSafe(c.triage)}</Text>
          <Text style={{ fontSize: 9, color: c.resolved ? C.quiet : C.forest, fontFamily: c.resolved ? "Helvetica" : "Helvetica-Bold" }}>{pdfSafe(c.status)}</Text>
        </View>
      </View>
      {c.items.map((it, i) => (
        <View key={i}>
          <Text style={s.itemLine}>
            <Text style={s.bold}>{pdfSafe(it.question)}</Text>
            <Text style={[s.bold, { color: it.concerning ? C.red : C.amberText }]}> · {pdfSafe(it.answer)}</Text>
          </Text>
          {it.note ? <Text style={s.itemNote}>“{pdfSafe(it.note)}”</Text> : null}
        </View>
      ))}
    </View>
  );
}

export function VetSummaryDocument({ data }: { data: VetPdfData }) {
  const { labels: L, noneText } = data;
  const { serious, milder } = data.flagged;
  return (
    <Document title={pdfSafe(data.title)} author="Kya & Co." creator="Kya & Co." producer="Kya & Co.">
      <Page size={data.pageSize} style={s.page}>
        <Text style={s.title}>{pdfSafe(data.name)}</Text>
        {data.species ? <Text style={s.species}>{pdfSafe(data.species)}</Text> : null}
        <Text style={s.meta}>{pdfSafe(data.generatedLine)}</Text>
        <View style={s.headerRule} />

        <View style={s.section} minPresenceAhead={40}>
          <Text style={s.heading}>{L.identity}</Text>
          <View style={s.idGrid}>
            {data.identity.map((f) => (
              <View key={f.label} style={s.idCell} wrap={false}>
                <Text style={s.idLabel}>{pdfSafe(f.label)}</Text>
                <Text style={f.value ? s.idValue : s.idEmpty}>{pdfSafe(f.value ?? f.empty ?? noneText)}</Text>
              </View>
            ))}
          </View>
        </View>

        <TextSection label={L.weight} text={data.weightText} none={noneText} />
        <TextSection label={L.diet} text={data.dietText} none={noneText} />
        <TextSection label={L.meds} text={data.meds} none={noneText} />

        <View style={s.section} minPresenceAhead={60}>
          <Text style={s.heading}>{L.flagged}</Text>
          {serious.length + milder.length === 0 ? (
            <Text style={s.none}>{L.noFlagged}</Text>
          ) : (
            <>
              {serious.length > 0 && <Text style={[s.group, { color: C.red }]}>{L.seriousGroup}</Text>}
              {serious.map((c, i) => <Check key={`s${i}`} c={c} serious />)}
              {milder.length > 0 && <Text style={[s.group, { color: C.quiet, marginTop: serious.length ? 10 : 6 }]}>{L.milderGroup}</Text>}
              {milder.map((c, i) => <Check key={`m${i}`} c={c} serious={false} />)}
            </>
          )}
        </View>

        <TextSection label={L.handling} text={data.handling} none={noneText} />

        {data.weights.length > 0 && (
          // The appendix starts on its own page, and is one wrapping block,
          // so the column headings (fixed) head every page of the log and are
          // never left alone at the foot of the summary's last page.
          <View style={s.appendix} break>
            <Text style={s.heading}>{L.appendix}</Text>
            <Text style={s.meta}>{L.entries}</Text>
            <View style={s.tHeader} fixed>
              <Text style={[s.th, s.colDate]}>{L.colDate}</Text>
              <Text style={[s.th, s.colContext]}> </Text>
              <Text style={[s.th, s.colWeight]}>{L.colWeight}</Text>
            </View>
            {data.weights.map((w, i) => (
              <View key={i} style={s.tRow} wrap={false}>
                {/* One line per weigh-in where it fits (date, then meal, who
                    and note), so a vet reads a long log in a few pages. */}
                <Text style={s.colDate}>{pdfSafe(w.when)}</Text>
                <Text style={[s.colContext, s.context]}>{w.context ? pdfSafe(w.context) : ""}</Text>
                <Text style={[s.colWeight, s.bold]}>{w.grams}</Text>
              </View>
            ))}
          </View>
        )}

        {/* The same line at the foot of every page, so a loose page still
            says whose it is. (No page numbers: react-pdf 4.9 draws a render()
            text blank, and it broke long weight logs.) */}
        <Text style={s.footer} fixed>{pdfSafe(`${data.title} · ${data.generatedLine}`)}</Text>
      </Page>
    </Document>
  );
}

/** The PDF as a blob. */
export async function vetSummaryPdfBlob(data: VetPdfData): Promise<Blob> {
  return pdf(<VetSummaryDocument data={data} />).toBlob();
}

/** "Kiwi's summary" → "kiwis-summary"; accents dropped so every app and
 *  email client keeps the file name. */
export function pdfFileName(base: string): string {
  const slug = base.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return `${slug || "vet-summary"}.pdf`;
}
