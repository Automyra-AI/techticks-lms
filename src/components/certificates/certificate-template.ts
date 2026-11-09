/**
 * The printable certificate, as a standalone HTML document.
 *
 * Opened in its own window so the student can print it or save it as a PDF —
 * the page is sized to a landscape A4 and the browser's own print dialog does
 * the rest, which avoids shipping a PDF library for one page.
 *
 * Everything is inline except the two web fonts and the logo, so the saved
 * file keeps its appearance away from the app.
 */
export function certificateHtml({
  studentName,
  courseTitle,
  periodStart,
  periodEnd,
  logoUrl,
}: {
  studentName: string;
  courseTitle: string;
  periodStart?: string | null;
  periodEnd?: string | null;
  logoUrl: string;
}) {
  const pretty = (iso?: string | null) =>
    iso
      ? new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })
      : null;

  const from = pretty(periodStart);
  const to = pretty(periodEnd);
  const period = from && to ? ` Course was completed during the period from ${from} to ${to}.` : "";

  // Escape anything that comes from the database before it goes into markup.
  const esc = (value: string) =>
    value.replace(/[&<>"']/g, (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string
    );

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${esc(studentName)} — Certificate of Course Completion</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Great+Vibes&family=Poppins:wght@400;600;800&display=swap" rel="stylesheet">
<style>
  :root { --violet: #6d28ff; --ink: #11111a; }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body {
    font-family: Poppins, system-ui, sans-serif;
    background: #e9e9f2;
    display: flex; align-items: center; justify-content: center;
    min-height: 100vh; padding: 24px;
  }
  .sheet {
    position: relative; width: 1123px; max-width: 100%; aspect-ratio: 1123 / 794;
    background: #fff; overflow: hidden;
    box-shadow: 0 24px 64px -24px rgba(17, 17, 26, 0.35);
  }
  /* Soft ribbon wash behind the text, as on the printed design. */
  .wash { position: absolute; inset: 0; opacity: 0.5; }
  .frame { position: absolute; inset: 0; }
  .content { position: relative; height: 100%; padding: 92px 86px 64px; display: flex; flex-direction: column; }

  .brand { display: flex; align-items: center; justify-content: center; gap: 12px; margin-bottom: 34px; }
  .brand img { height: 34px; width: auto; }
  .brand .name { font-weight: 800; font-size: 25px; letter-spacing: 0.02em; color: var(--ink); }
  .brand .tag { font-size: 8px; letter-spacing: 0.34em; color: #6b6b7b; margin-top: 2px; }

  h1 { font-size: 72px; font-weight: 800; line-height: 0.95; letter-spacing: -0.02em; color: var(--ink); }
  .sub { font-size: 34px; font-weight: 400; color: var(--ink); margin-top: 2px; }

  .given { margin-top: 34px; font-size: 15px; color: var(--ink); }
  .recipient {
    font-family: "Great Vibes", cursive; font-size: 76px; line-height: 1.1; color: var(--ink);
    text-align: center; margin: 10px 0 0;
  }
  .rule { border-bottom: 1px solid #2b2b38; margin: 6px 0 26px; }

  .body { font-size: 14.5px; line-height: 1.75; color: var(--ink); text-align: justify; max-width: 940px; }

  .sign { margin-top: auto; display: flex; align-items: flex-end; justify-content: space-between; gap: 40px; }
  .sign .line { width: 240px; border-top: 1px solid #2b2b38; padding-top: 8px; font-size: 13px; color: #33333f; }
  .sign .line.right { text-align: right; }
  .tools { display: flex; gap: 20px; align-items: center; justify-content: center; padding-bottom: 6px; }
  .tools span { font-size: 22px; color: var(--ink); }

  .ai-badge { position: absolute; top: 86px; right: 86px; }

  @media print {
    @page { size: A4 landscape; margin: 0; }
    body { background: #fff; padding: 0; }
    .sheet { box-shadow: none; width: 100%; height: 100vh; }
  }
</style>
</head>
<body>
  <div class="sheet">
    <svg class="wash" viewBox="0 0 1123 794" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="w" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#b9a8ff" stop-opacity="0.55"/>
          <stop offset="100%" stop-color="#e7e1ff" stop-opacity="0.15"/>
        </linearGradient>
      </defs>
      <path d="M-40 250 C 240 120, 300 520, 620 420 S 980 180, 1180 300 L 1180 -40 L -40 -40 Z" fill="url(#w)"/>
      <path d="M-40 560 C 260 420, 420 760, 700 650 S 1000 520, 1180 600 L 1180 834 L -40 834 Z" fill="url(#w)" opacity="0.7"/>
    </svg>

    <!-- Circuit-style corner frame -->
    <svg class="frame" viewBox="0 0 1123 794" fill="none" aria-hidden="true">
      <g stroke="#6d28ff" stroke-width="3">
        <path d="M36 150 L36 60 L126 60"/>
        <path d="M62 150 L62 86 L126 86" stroke-width="2"/>
        <path d="M1087 150 L1087 60 L997 60"/>
        <path d="M1061 150 L1061 86 L997 86" stroke-width="2"/>
        <path d="M36 644 L36 734 L126 734"/>
        <path d="M1087 644 L1087 734 L997 734"/>
        <path d="M150 60 L430 60 L470 26 L653 26 L693 60 L973 60" stroke-width="2"/>
        <path d="M150 734 L430 734 L470 768 L653 768 L693 734 L973 734" stroke-width="2"/>
      </g>
      <g fill="#6d28ff">
        <rect x="455" y="52" width="46" height="7" rx="3"/>
        <rect x="512" y="52" width="26" height="7" rx="3"/>
        <rect x="585" y="52" width="26" height="7" rx="3"/>
        <rect x="622" y="52" width="46" height="7" rx="3"/>
        <circle cx="561" cy="100" r="9"/>
        <rect x="470" y="762" width="80" height="9" rx="4" opacity="0.85"/>
        <rect x="573" y="762" width="80" height="9" rx="4" opacity="0.85"/>
      </g>
      <path d="M561 60 L561 92" stroke="#6d28ff" stroke-width="3"/>
    </svg>

    <!-- AI chip mark, top right -->
    <svg class="ai-badge" width="118" height="118" viewBox="0 0 118 118" fill="none" aria-hidden="true">
      <g stroke="#6d28ff" stroke-width="4" stroke-linecap="round">
        <circle cx="52" cy="59" r="30"/>
        <path d="M52 20 L52 8 M52 110 L52 98 M13 59 L1 59 M91 59 L103 59"/>
        <path d="M82 40 L104 30 M82 78 L104 88"/>
      </g>
      <circle cx="104" cy="30" r="5" fill="#6d28ff"/>
      <circle cx="104" cy="88" r="5" fill="#6d28ff"/>
      <text x="52" y="68" text-anchor="middle" font-family="Poppins, sans-serif" font-size="22" font-weight="800" fill="#6d28ff">AI</text>
    </svg>

    <div class="content">
      <div class="brand">
        <img src="${esc(logoUrl)}" alt="">
        <div>
          <div class="name">TECHTICKS</div>
          <div class="tag">CREATE, WORK, INSPIRE</div>
        </div>
      </div>

      <h1>Certificate</h1>
      <div class="sub">of course completion</div>

      <div class="given">This certificate is given to :</div>
      <div class="recipient">${esc(studentName)}</div>
      <div class="rule"></div>

      <p class="body">
        This certificate is awarded for the successful completion of the ${esc(courseTitle)}. The
        recipient has gained hands-on practical knowledge of AI automation tools including n8n,
        Zapier, and Make.com, along with workflow automation, real-world applications and service
        delivery on freelancing platforms such as Upwork, Fiverr and LinkedIn.${esc(period)}
      </p>

      <div class="sign">
        <div class="line">CEO, TechTicks</div>
        <div class="tools">
          <span>&#9881;</span><span>&#10033;</span><span>&#9900;</span><span>&#9883;</span><span>&#9636;</span>
        </div>
        <div class="line right">Instructor</div>
      </div>
    </div>
  </div>
</body>
</html>`;
}
