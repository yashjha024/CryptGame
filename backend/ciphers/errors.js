/**
 * Error thrown by cipher modules when the caller's input (text or key) is
 * invalid for the algorithm. The message is written for end users and is safe
 * to return to clients; the API maps these errors to HTTP 400. Any other error
 * thrown by a cipher is treated as an internal error.
 */
class CipherInputError extends Error {
  /**
   * @param {string} message - user-facing description of the problem
   * @param {'text'|'key'} [field] - which input is invalid
   */
  constructor(message, field = 'text') {
    super(message);
    this.name = 'CipherInputError';
    this.field = field;
  }
}

module.exports = { CipherInputError };
