/**
 * The printable certificate, as a standalone HTML document.
 *
 * The artwork itself — frame, circuit tracery, waves, logo, AI mark, tool row
 * and the headings — is the designer's own file, served from
 * /certificate-base.png with only the recipient's name, the rule under it and
 * the body paragraph painted out. Everything removed is redrawn here, so the
 * page matches the original design exactly while still being filled in per
 * student.
 *
 * Every coordinate below is a fraction of that artwork's 2000 x 1414 pixels,
 * measured off the original, so the layout holds at any size. Sizes use `cqw`
 * (1% of the sheet's width) for the same reason — the sheet scales to the
 * window on screen and to a landscape A4 when printed, and the text scales
 * with it.
 */

/** Script faces offered for the recipient's name, closest match first. */
export const SCRIPT_FONTS = [
  { id: "Alex Brush", label: "Alex Brush", drop: 0.24 },
  { id: "Great Vibes", label: "Great Vibes", drop: 0.26 },
  { id: "Allura", label: "Allura", drop: 0.25 },
  { id: "Parisienne", label: "Parisienne", drop: 0.22 },
  { id: "Yellowtail", label: "Yellowtail", drop: 0.20 },
  { id: "Sacramento", label: "Sacramento", drop: 0.22 },
] as const;

export type ScriptFont = (typeof SCRIPT_FONTS)[number]["id"];

export const DEFAULT_SCRIPT_FONT: ScriptFont = "Alex Brush";

/** The wording on the printed design, with the course name left open. */
export const DEFAULT_COURSE_LABEL = "AI-Automation Course";

export type CertificateFields = {
  /** The name as it should be printed — an admin may correct the spelling. */
  studentName: string;
  courseLabel?: string | null;
  periodStart?: string | null;
  periodEnd?: string | null;
  /** Origin the artwork is served from, e.g. window.location.origin. */
  baseUrl?: string;
  scriptFont?: string | null;
  /** Signature images, as data URLs or absolute URLs. */
  ceoSignature?: string | null;
  instructorSignature?: string | null;
  /** Drop the window chrome — used for the live preview inside the app. */
  compact?: boolean;
};

const esc = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string
  );

/** "2026-04-27" → "April 27, 2026". Anything unparseable is left out. */
function prettyDate(iso?: string | null) {
  if (!iso) return null;
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso}T00:00:00` : iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
}

export function certificateHtml({
  studentName,
  courseLabel,
  periodStart,
  periodEnd,
  baseUrl = "",
  scriptFont,
  ceoSignature,
  instructorSignature,
  compact = false,
}: CertificateFields) {
  const font = SCRIPT_FONTS.find((f) => f.id === scriptFont) ?? SCRIPT_FONTS[0];
  const course = (courseLabel || DEFAULT_COURSE_LABEL).trim();

  const from = prettyDate(periodStart);
  const to = prettyDate(periodEnd);
  const period = from && to ? ` Course was completed during the period from ${from} to ${to}.` : "";

  const body =
    `This certificate is awarded for the successful completion of the ${course}. ` +
    `The recipient has gained hands-on practical knowledge of AI automation tools including n8n, ` +
    `Zapier, and Make.com, along with workflow automation, real-world applications and service ` +
    `delivery on freelancing platforms such as Upwork, Fiverr and Linkedin.${period}`;

  const signature = (src: string | null | undefined, side: "left" | "right") =>
    src
      ? `<img class="sig ${side}" src="${esc(src)}" alt="">`
      : "";

  const fontQuery = [...new Set([font.id, "Montserrat"])]
    .map((f) => `family=${f.replace(/ /g, "+")}${f === "Montserrat" ? ":wght@400;500" : ""}`)
    .join("&");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(studentName)} — Certificate of Course Completion</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?${fontQuery}&display=swap" rel="stylesheet">
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body {
    background: ${compact ? "#fff" : "#e9e9f2"};
    display: flex; align-items: flex-start; justify-content: center;
    padding: ${compact ? "0" : "24px"};
    -webkit-print-color-adjust: exact; print-color-adjust: exact;
  }

  /* The sheet is the artwork. Everything else is placed on top of it, in
     percentages of the original 2000 x 1414 design. */
  .sheet {
    position: relative;
    width: min(297mm, 100%);
    aspect-ratio: 2000 / 1414;
    container-type: inline-size;
    background: #fff;
    overflow: hidden;
    ${compact ? "" : "box-shadow: 0 24px 64px -24px rgba(17, 17, 26, 0.35);"}
  }
  .art { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }

  /* Recipient. The rule sits at y=773 of 1414 and the script sits on it, with
     its descenders crossing the line exactly as on the printed design. */
  .name-row { position: absolute; left: 11.25%; width: 74.85%; bottom: 45.26%; }
  .name {
    font-family: "${font.id}", cursive;
    font-size: 8.55cqw; line-height: 1; text-align: center; color: #0b0b12;
    white-space: nowrap;
    margin-bottom: -${font.drop}em;
  }
  .rule { border-bottom: 0.1cqw solid #1b1b24; }

  /* Body paragraph: x 226→1774 with a 46.5px line pitch. Montserrat at this
     size reproduces the original's measured line widths and its line breaks. */
  .body {
    position: absolute; left: 11.3%; width: 77.4%; top: 59.32%;
    font-family: Montserrat, system-ui, sans-serif;
    font-size: 1.546cqw; line-height: 1.504; text-align: justify; color: #11111a;
  }

  /* Signatures sit just above the two rules at y=1207. */
  .sig {
    position: absolute; bottom: 14.92%;
    max-height: 6cqw; max-width: 20cqw; width: auto;
    transform: translateX(-50%);
    object-fit: contain;
  }
  .sig.left { left: 17.8%; }
  .sig.right { left: 82.18%; }

  @media print {
    @page { size: A4 landscape; margin: 0; }
    body { background: #fff; padding: 0; display: block; }
    .sheet { width: 297mm; height: 210mm; aspect-ratio: auto; box-shadow: none; }
  }
</style>
</head>
<body>
  <div class="sheet">
    <img class="art" src="${esc(baseUrl)}/certificate-base.png" alt="">
    <div class="name-row">
      <div class="name">${esc(studentName)}</div>
      <div class="rule"></div>
    </div>
    <p class="body">${esc(body)}</p>
    ${signature(ceoSignature, "left")}
    ${signature(instructorSignature, "right")}
  </div>
</body>
</html>`;
}
