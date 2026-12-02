import SessionRenewal from "@/components/SessionRenewal";
import { cloudReady, memberSession } from "@/lib/local";
import { readAtlasCatalog } from "@/lib/atlas-catalog";
import { journalSettings } from "@/lib/journal";
import Home from "@/components/Home";
import AccessGate from "@/components/AccessGate";
export const dynamic = "force-dynamic";
export default async function Page() {
  const member = await memberSession();
  if (!member) return <AccessGate />;
  const journal = journalSettings();
  const catalog = await readAtlasCatalog(journal);
  return (
    <>
      <Home initialCatalog={catalog} journal={journal} member={member} />
      {cloudReady() && <SessionRenewal />}
    </>
  );
}
