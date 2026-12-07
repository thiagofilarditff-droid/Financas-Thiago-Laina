/** The --cat-N tokens of styles.css (slot from the category's own identity, see `categoryColorIndex`);
 *  -1 is the un-itemized part of an invoice, drawn in a plain line color. */
export const categoryColor = (colorIndex: number) => (colorIndex < 0 ? 'var(--line-2)' : `var(--cat-${colorIndex + 1})`);
