import SessionRenewal from "@/components/SessionRenewal";
import { cloudReady, localAccess } from "@/lib/local";
import { readAlbum } from "@/lib/album-storage";
import { journalSettings } from "@/lib/journal";
import Home from "@/components/Home";
import AccessGate from "@/components/AccessGate";
export const dynamic = "force-dynamic";
export default async function Page() {
  if (!(await localAccess())) return <AccessGate />;
  let album;
  try {
    album = await readAlbum();
  } catch {
    album = {
      title: "旅行相册",
      description: "相册暂时无法读取，请稍后再试。",
      cover: "",
      photos: [],
      canUpload: false,
    };
  }
  return (
    <>
      <Home album={album} journal={journalSettings()} />
      {cloudReady() && <SessionRenewal />}
    </>
  );
}
