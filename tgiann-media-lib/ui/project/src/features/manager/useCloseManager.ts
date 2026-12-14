import { useAppDispatch } from "@/app/hooks";
import { closeAll } from "@/app/actions";
import { fetchNui } from "@/lib/nui";

/** Closes the window here and tells Lua (focus back, the calling script reopens its panel) */
export function useCloseManager() {
  const dispatch = useAppDispatch();
  return () => {
    dispatch(closeAll());
    fetchNui("managerClose").catch(() => {});
  };
}
