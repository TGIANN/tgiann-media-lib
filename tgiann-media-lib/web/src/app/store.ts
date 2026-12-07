import { configureStore } from "@reduxjs/toolkit";
import { bindStore } from "@/lib/storeRef";
import langReducer from "@/store/langSlice";
import managerReducer from "@/features/manager/managerSlice";

const store = configureStore({
  reducer: {
    lang: langReducer,
    manager: managerReducer,
  },
});

bindStore(store);

export default store;

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
