import "dotenv/config";

function parseAdminEmails(value) {
  return String(value || "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

function parseCorsOrigins(value) {
  return String(value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export const env = {
  port: Number(process.env.PORT || 8787),
  databaseUrl: process.env.DATABASE_URL || "",
  sessionSecret: process.env.SESSION_SECRET || "dev-secret",
  corsOrigins: parseCorsOrigins(process.env.CORS_ORIGIN || "http://localhost:4173"),
  adminEmails: parseAdminEmails(process.env.ADMIN_EMAILS),
};
