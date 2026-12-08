import { readFileSync } from "node:fs";
import path from "node:path";

const sourcePath = path.join(process.cwd(), "index.html");
const source = readFileSync(sourcePath, "utf8");

const extractMarkup = (pattern, label) => {
  const match = source.match(pattern);
  if (!match) {
    throw new Error(`Could not find ${label} in ${sourcePath}`);
  }
  return match[0];
};

const updateNavigation = markup => markup
  .replace(/\bhref=(["'])#([^"']+)\1/gi, (_match, quote, target) => `href=${quote}/#${target}${quote}`)
  .replace(/href=(["'])\/#arlo-deck\1/gi, 'href="/arlo-deck"');

const headerMarkup = updateNavigation(
  extractMarkup(/<header class="nav">[\s\S]*?<\/header>/i, "the site navigation")
);
const mobileMenuMarkup = updateNavigation(
  extractMarkup(/<div\s+class="mobile-menu"[\s\S]*?<\/div>/i, "the mobile navigation")
);
const deckMarkup = extractMarkup(
  /<section class="arlo-deck-section" id="arlo-deck"[\s\S]*?<\/section>/i,
  "the ARLO Deck section"
).replace(
  /\bsrc=(["'])\.\/images\/([^"']+)\1/gi,
  (_match, quote, filename) => `src=${quote}/images/${filename}${quote}`
);
const footerMarkup = updateNavigation(
  extractMarkup(/<footer>[\s\S]*?<\/footer>/i, "the site footer")
);
const pageMarkup = [
  headerMarkup,
  mobileMenuMarkup,
  '<main id="main-content">',
  deckMarkup,
  "</main>",
  footerMarkup
].join("");

export const metadata = {
  title: "ARLO Deck | ARLO OS",
  description:
    "Turn your Android phone into a companion for ARLO OS. Manage desktop apps, use remote controls, and preview your connected PC.",
  alternates: {
    canonical: "/arlo-deck"
  }
};

export default function ArloDeckPage() {
  return (
    <>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <div dangerouslySetInnerHTML={{ __html: pageMarkup }} />
    </>
  );
}
