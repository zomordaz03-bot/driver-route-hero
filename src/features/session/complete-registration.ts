/** A saved session opens the app before uploads; upload failures never undo sign-in. */
export function completeRegistration<T>(
  openApp: () => void,
  uploadDocuments: () => Promise<T>,
): Promise<T> {
  openApp();
  return uploadDocuments();
}