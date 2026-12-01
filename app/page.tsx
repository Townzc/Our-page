import SessionRenewal from "@/components/SessionRenewal";
import { cloudReady, localAccess } from "@/lib/local";
import { readAtlasCatalog } from "@/lib/atlas-catalog";
import { journalSettings } from "@/lib/journal";
import Home from "@/components/Home";
import AccessGate from "@/components/AccessGate";
export const dynamic = "force-dynamic";
export default async function Page() {
  if (!(await localAccess())) return <AccessGate />;
  const journal = journalSettings();
  const catalog = await readAtlasCatalog(journal);
  return (
    <>
      <Home initialCatalog={catalog} journal={journal} />
      {cloudReady() && <SessionRenewal />}
    </>
  );
}
