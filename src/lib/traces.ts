// What this app leaves on the device besides the login itself. Signing out clears it, so the next person to use a
// shared computer or phone does not see messages with amounts in them, or the last person's categories.
// Entries still waiting to sync are kept: they are stored under their owner's id and would otherwise be lost.
export const SIGNED_OUT = "coinleaf:signed-out";

export function clearDeviceTraces() {
  try {
    sessionStorage.removeItem("cl-notes");
    for (const k of Object.keys(localStorage)) if (k === "cl-space" || k === "coinleaf.lastUser" || k.startsWith("coinleaf.lists.")) localStorage.removeItem(k);
  } catch {
    /* storage can be blocked, then there is nothing to clear */
  }
  window.dispatchEvent(new Event(SIGNED_OUT));
}
