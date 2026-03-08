/**
 * Parses the request body from an incoming HTTP request.
 * @param {http.IncomingMessage} req
 * @returns {Promise<string>}
 */
function getBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => resolve(body));
    req.on("error", (err) => reject(err));
  });
}

module.exports = { getBody };
