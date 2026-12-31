/** Creates an error whose message is safe to show to the client. */
function httpError(statusCode, message) {
  return Object.assign(new Error(message), { statusCode, expose: true });
}

module.exports = { httpError };
