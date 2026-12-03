/**
 * report-page.ts — the printed lab report's page box (A4).
 *
 * "Page X of Y" prints in the page's bottom margin. It sat in a 7 mm margin
 * at the very edge of the paper; the owner, from a printed report
 * (2083-08-17), wanted it about 3 cm higher. So the margin is 30 mm deeper
 * and the number keeps its old 7 mm strip at the top of it: it prints 30 mm
 * higher, and everything else on the page moves up with it.
 */

/** Space under the page number, below where it used to print. */
export const PAGE_NUMBER_LIFT_MM = 30;
/** The strip the page number prints in. */
export const PAGE_NUMBER_STRIP_MM = 7;
/** The page's bottom margin: the strip plus the space under it. */
export const PAGE_BOTTOM_MARGIN_MM = PAGE_NUMBER_STRIP_MM + PAGE_NUMBER_LIFT_MM;
/** What is left of an A4 page above that margin. */
export const PAGE_CONTENT_MM = 297 - PAGE_BOTTOM_MARGIN_MM;
