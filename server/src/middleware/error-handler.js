import { HttpError } from "../lib/http-error.js";

export function notFoundHandler(request, _response, next) {
  next(new HttpError(404, `Route introuvable: ${request.method} ${request.originalUrl}`));
}

export function errorHandler(error, _request, response, _next) {
  const status = error instanceof HttpError ? error.status : 500;
  const payload = {
    ok: false,
    error: error.message || "Erreur serveur inattendue.",
  };

  if (error instanceof HttpError && error.details) {
    payload.details = error.details;
  }

  response.status(status).json(payload);
}
