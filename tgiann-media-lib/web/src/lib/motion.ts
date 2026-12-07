import type { Transition } from "motion/react";

/** Default spring: critically damped (no overshoot), interruptible from the on-screen value */
export const SPRING: Transition = { type: "spring", duration: 0.35, bounce: 0 };

/** Selection indicators (segmented control thumb): a touch quicker than surface moves */
export const SPRING_FAST: Transition = { type: "spring", duration: 0.28, bounce: 0 };
