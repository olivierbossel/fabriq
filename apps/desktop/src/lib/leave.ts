/**
 * Leaving the open project: closing it, opening another one, going to another workspace, installing an update or closing
 * the app. Each of them calls `askToLeave` first; the project's screen answers, with a question when something is not
 * saved.
 */
type Guard = () => Promise<boolean>;

let guard: Guard | null = null;
let asking: Promise<boolean> | null = null;

/** The open project's screen; returns how to take it away. */
export function guardLeaving(g: Guard): () => void {
  guard = g;
  return () => {
    if (guard === g) guard = null;
  };
}

/** False: the user stays. Asked twice at once, it is one question. */
export function askToLeave(): Promise<boolean> {
  asking ??= (guard ? guard() : Promise.resolve(true)).finally(() => {
    asking = null;
  });
  return asking;
}
