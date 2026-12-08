// Loaded on demand by MotionProvider, so the animation features stay out of the
// first-load bundle. A local binding rather than a re-export, which the barrel-file
// lint rule refuses.
import { domAnimation } from "framer-motion";

export const features = domAnimation;
