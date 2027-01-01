import type { Metadata } from "next";
import { Button, Card, PageHeader } from "@/components/ui";

export const metadata: Metadata = {
  title: "Developers | ROAMIGO",
  description: "Explore ROAMIGO's read-only Partner API and request catalog access for your integration.",
};

const endpoints = [
  ["/partner/v1/tour-packages?page=1", "Published package summaries, 20 per page, with a hasMore indicator."],
  ["/partner/v1/tour-packages/{id}", "A published package and its ordered itinerary, activities and stop durations."],
  ["/partner/v1/vehicle-types", "Active vehicle category IDs and names."],
  ["/partner/v1/booking-policy", "Advance booking notice, Philippine timezone and earliest departure date."],
] as const;

export default function DevelopersPage() {
  return (
    <main className="flex-1 bg-gradient-to-br from-surface-warm via-background to-background px-4 py-10 sm:px-8 sm:py-12">
      <div className="mx-auto max-w-7xl space-y-8">
        <PageHeader
          eyebrow="Developers"
          title="Connect with the ROAMIGO catalog"
          description="Display Cebu tour packages and vehicle categories in your hotel, travel agency or partner system through our read-only Partner API."
          actions={<Button href="/contact">Request API access</Button>}
        />

        <div className="grid items-start gap-6 lg:grid-cols-2">
          <Card>
            <h2 className="text-xl font-bold">Request a partner key</h2>
            <p className="mt-3 leading-7 text-muted-foreground">Contact Planet J with your organization name, integration purpose and the catalog information you need. Access is issued by an administrator after review.</p>
            <p className="mt-3 leading-7 text-muted-foreground">Your key provides catalog:read permission, has an expiry date and allows up to 60 requests per minute. Keep it on your server and send it in the X-API-Key header over HTTPS.</p>
            <p className="mt-3 leading-7 text-muted-foreground">Once access is approved, we will provide the API base URL and your key through an agreed secure channel. Keys are shown once and can be revoked or replaced.</p>
          </Card>
          <Card>
            <h2 className="text-xl font-bold">What you can access</h2>
            <p className="mt-3 leading-7 text-muted-foreground">The API shares published package descriptions, itinerary names, activities, durations, vehicle categories and booking notice rules.</p>
            <p className="mt-3 leading-7 text-muted-foreground">This version excludes prices, customer records, private pickup addresses, bookings, payments, driver assignments and live locations. It does not create bookings or reserve vehicles.</p>
            <p className="mt-3 leading-7 text-muted-foreground">Customers can continue planning and booking through ROAMIGO.</p>
            <Button href="/tour-packages" variant="outline" className="mt-4">Browse tour packages</Button>
          </Card>
        </div>

        <Card>
          <h2 className="text-xl font-bold">Catalog endpoints</h2>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">All endpoints use GET and require a valid partner key. Paths below are relative to the API base URL provided with your access.</p>
          <dl className="mt-5 divide-y divide-border">
            {endpoints.map(([path, description]) => (
              <div key={path} className="grid gap-2 py-4 sm:grid-cols-2 sm:gap-6">
                <dt className="min-w-0"><code className="break-all text-sm font-semibold">GET {path}</code></dt>
                <dd className="text-sm leading-6 text-muted-foreground">{description}</dd>
              </div>
            ))}
          </dl>
        </Card>

        <Card>
          <h2 className="text-xl font-bold">Handle API responses</h2>
          <p className="mt-3 leading-7 text-muted-foreground">A 401 response means the key is missing, invalid, expired or revoked. A 429 response means the request limit has been reached; wait one minute before retrying. A 400 response indicates invalid parameters, and a 404 response means the package is unavailable.</p>
          <p className="mt-3 leading-7 text-muted-foreground">For a lost key or an integration issue, contact Planet J. Never include your secret key in a support message.</p>
        </Card>
      </div>
    </main>
  );
}
