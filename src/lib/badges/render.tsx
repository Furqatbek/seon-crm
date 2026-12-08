import { readFile } from "node:fs/promises";
import path from "node:path";

import { Font, renderToBuffer } from "@react-pdf/renderer";

import { StudentCards, type CardCentre, type CardStudent } from "./student-card";

// Read from the repository at run time; next.config.ts sends the folder along with the route.
const ASSETS = path.join(process.cwd(), "src/lib/badges/assets");
let registered = false;

function registerFonts() {
  if (registered) return;
  registered = true;
  Font.register({
    family: "Chakra Petch",
    fonts: [
      { src: path.join(ASSETS, "ChakraPetch-SemiBold.ttf"), fontWeight: 600 },
      { src: path.join(ASSETS, "ChakraPetch-Bold.ttf"), fontWeight: 700 },
    ],
  });
  Font.register({
    family: "Inter",
    fonts: [
      { src: path.join(ASSETS, "Inter-Regular.ttf"), fontWeight: 400 },
      { src: path.join(ASSETS, "Inter-SemiBold.ttf"), fontWeight: 600 },
    ],
  });
  // Names and addresses break between words only.
  Font.registerHyphenationCallback((word) => [word]);
}

/** The cards of these students as one PDF, two pages each. */
export async function renderStudentCards(students: CardStudent[], centre: CardCentre, title: string): Promise<Buffer> {
  registerFonts();
  const logo = await readFile(path.join(ASSETS, "logo.png"));
  return renderToBuffer(<StudentCards students={students} centre={centre} logo={logo} title={title} />);
}
