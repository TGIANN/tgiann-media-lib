import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { closeAll } from "@/app/actions";
import type { CatalogKind, ManagerCatalog, ManagerOpenPayload } from "@/types/media";

export type ManagerTab = CatalogKind | "storage";

export interface ManagerState {
  open: boolean;
  /** The studio runs: the window hides without losing its state */
  hidden: boolean;
  title: string | null;
  catalogs: ManagerCatalog[];
  tab: ManagerTab;
  /** kind -> file names in images/ ("furniture_x.webp": true) */
  existing: Partial<Record<CatalogKind, Record<string, boolean>>>;
  /** images/ path -> data URI of a photo taken this session (files show after a restart) */
  localPhotos: Record<string, string>;
}

const initialState: ManagerState = {
  open: false,
  hidden: false,
  title: null,
  catalogs: [],
  tab: "storage",
  existing: {},
  localPhotos: {},
};

const managerSlice = createSlice({
  name: "manager",
  initialState,
  reducers: {
    openManager: (state, action: PayloadAction<ManagerOpenPayload>) => {
      state.open = true;
      state.hidden = false;
      state.title = action.payload.title ?? null;
      state.catalogs = action.payload.catalogs ?? [];
      state.tab = state.catalogs[0]?.kind ?? "storage";
    },
    setHidden: (state, action: PayloadAction<boolean>) => {
      state.hidden = action.payload;
    },
    setTab: (state, action: PayloadAction<ManagerTab>) => {
      state.tab = action.payload;
    },
    setExisting: (state, action: PayloadAction<{ kind: CatalogKind; files: Record<string, boolean> }>) => {
      state.existing[action.payload.kind] = action.payload.files;
    },
    addLocalPhoto: (state, action: PayloadAction<{ path: string; dataUri: string }>) => {
      state.localPhotos[action.payload.path] = action.payload.dataUri;
      const match = /^images\/(furniture|shellmodel)_/.exec(action.payload.path);
      if (!match) return;
      const kind = match[1] as CatalogKind;
      const file = action.payload.path.slice("images/".length);
      state.existing[kind] = { ...state.existing[kind], [file]: true };
    },
  },
  extraReducers: (builder) => {
    builder.addCase(closeAll, (state) => {
      state.open = false;
      state.hidden = false;
    });
  },
});

export const { openManager, setHidden, setTab, setExisting, addLocalPhoto } = managerSlice.actions;
export default managerSlice.reducer;
