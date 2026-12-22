/** Works on plain http too, unlike crypto.randomUUID, so the app can be tried on a phone during development. */
export const newId = () =>
  [...crypto.getRandomValues(new Uint8Array(12))].map((byte) => byte.toString(16).padStart(2, '0')).join('')
