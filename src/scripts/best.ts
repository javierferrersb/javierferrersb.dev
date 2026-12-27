/** The best score of this visitor in one game. Without storage, for example in a private window, it lasts until the page closes. */
export const bestOf = (key: string) => {
  let best: number | undefined;
  const get = () => {
    if (best !== undefined) return best;
    try {
      best = Number(localStorage.getItem(key)) || 0;
    } catch {
      best = 0;
    }
    return best;
  };
  /** Keeps the score if it is better. */
  const offer = (points: number) => {
    if (points <= get()) return;
    best = points;
    try {
      localStorage.setItem(key, String(best));
    } catch {
      // It stays in `best`.
    }
  };
  return { get, offer };
};
