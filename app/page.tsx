import SessionRenewal from "@/components/SessionRenewal";
import { cloudReady, memberSession } from "@/lib/local";
import { readAtlasCatalog } from "@/lib/atlas-catalog";
import { journalSettings } from "@/lib/journal";
import { hasSoundtrack } from "@/lib/soundtrack";
import Home from "@/components/Home";
import AccessGate from "@/components/AccessGate";
export const dynamic = "force-dynamic";
export default async function Page() {
  const member = await memberSession();
  if (!member) return <AccessGate />;
  const journal = journalSettings();
  // Know the audio source before the first tap. Waiting for a fetch inside
  // that tap may lose the browser's permission to start audible playback.
  const [catalog, soundtrack] = await Promise.all([
    readAtlasCatalog(journal),
    hasSoundtrack().catch(() => null),
  ]);
  return (
    <>
      <Home
        initialCatalog={catalog}
        journal={journal}
        member={member}
        initialSoundtrack={soundtrack}
      />
      {cloudReady() && <SessionRenewal />}
    </>
  );
}
