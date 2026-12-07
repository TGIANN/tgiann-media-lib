import { useAppSelector } from "@/app/hooks";
import { GameRender } from "@/features/gameRender/GameRender";
import { ManagerWindow } from "./ManagerWindow";
import { PhotoFlash } from "./PhotoFlash";
import { ShootOverlay } from "./ShootOverlay";

/** Photo manager window plus the passive studio progress, camera flash and GameRender canvas */
export default function ManagerRoot() {
  const open = useAppSelector((s) => s.manager.open);
  return (
    <>
      {open && <ManagerWindow />}
      <ShootOverlay />
      <GameRender />
      <PhotoFlash />
    </>
  );
}
