/** Lines of text past a clipped box's bottom edge. */
export const overflowLines = (scrollHeight: number, clientHeight: number, lineHeight: number): number =>
  Math.max(0, Math.ceil((scrollHeight - clientHeight) / lineHeight));
