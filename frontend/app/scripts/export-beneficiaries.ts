// One-off: dump the hardcoded beneficiaries as the seed for Firestore.
// Run it on a commit that still has the data in BeneficiariesData.tsx:
//   cd frontend/app && npx tsx scripts/export-beneficiaries.ts > ../../backend/scripts/beneficiaries_seed.json
// then load it with backend/scripts/seed_beneficiaries.py.
process.env.REACT_APP_FIREBASE_STORAGE_BUCKET ||= "bucket";

const main = async () => {
  const { beneficiaries } = await import("../src/sections/components/beneficiaries/BeneficiariesData.tsx");

  // https://firebasestorage.googleapis.com/v0/b/<bucket>/o/beneficiaries%2FWS1-….JPG?alt=media → beneficiaries/WS1-….JPG
  const toPath = (url: string) => decodeURIComponent(new URL(url).pathname.split("/o/")[1]);

  // Angels have an empty transfer title; their number is in the image file name (WS10-BasiaMroz.JPG).
  const wsNumber = (b: { transferTitle?: string; sectionsImageUrl: string[] }) => {
    const m = /^WS(\d+)\b/.exec(b.transferTitle ?? "") ?? /\/WS(\d+)-/.exec(toPath(b.sectionsImageUrl[0]));
    if (!m) throw new Error(`No WS number for ${JSON.stringify(b.transferTitle)}`);
    return Number(m[1]);
  };

  const rows = beneficiaries.map((b) => ({
    id: b.id,
    number: wsNumber(b),
    name: b.name,
    disorder: b.disorder,
    transferTitle: b.transferTitle ?? "",
    description: b.description,
    images: b.sectionsImageUrl.map(toPath),
    afterHeartTransplant: !!b.afterHeartTransplant,
    angel: !!b.angel,
  }));
  console.log(JSON.stringify(rows, null, 2));
};

main();
