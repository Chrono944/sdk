// @ts-check
// What the packer refuses, said so the author can fix it.

/** What the clock would refuse, said so the author can fix it. */
export class PackError extends Error {
  /** @param {string} message */
  constructor(message) {
    super(message);
    this.name = "PackError";
  }
}
