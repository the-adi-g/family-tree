/** Card dimensions shared by the layout modules. Kept in its own file so
 * treeLayout and focusLayout can both import them without a circular value
 * dependency (treeLayout imports focusLayout for the focus-rooted layout). */
export const CARD_W = 220;
export const CARD_H = 84;
