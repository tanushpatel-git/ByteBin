import { useDispatch, useSelector } from "react-redux";
import type { AppDispatch, RootState } from "./index";

/**
 * Typed replacements for the raw react-redux hooks. Components import these instead of
 * `useDispatch`/`useSelector` so state and dispatch stay typed without annotating every call site.
 */
export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();