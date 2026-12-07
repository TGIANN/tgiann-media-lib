import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

export interface LangState {
  current: string | null;
  dict: Record<string, string>;
}

const initialState: LangState = {
  current: null,
  dict: {},
};

const langSlice = createSlice({
  name: "lang",
  initialState,
  reducers: {
    setLang: (state, action: PayloadAction<{ dict?: Record<string, string>; currentLang?: string | null }>) => {
      state.dict = action.payload.dict ?? {};
      if (action.payload.currentLang !== undefined) state.current = action.payload.currentLang;
    },
  },
});

export const { setLang } = langSlice.actions;
export default langSlice.reducer;
