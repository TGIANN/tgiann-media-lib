import { createAction } from "@reduxjs/toolkit";

/** Lua closed the manager (managerClose message) */
export const closeAll = createAction("app/closeAll");
