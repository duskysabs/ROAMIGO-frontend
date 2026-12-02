# Hosted request origin

Set APP_ORIGIN=https://roamigo-frontend.onrender.com on the Render service. This server-owned setting supplies the canonical external origin when request.url uses an internal HTTP address behind HTTPS termination. All existing API mutation origin checks use this value. Requests from foreign origins remain denied. Do not derive this setting from client input or forwarded headers. Leave it unset for local development.
