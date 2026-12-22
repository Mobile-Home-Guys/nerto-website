import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Next 16 only serves qualities on this allowlist; 90 is for the hero photo.
    qualities: [75, 90],
    /* YouTube thumbnails for videos without local posters, plus NERTO's
       supplied Filesafe portraits for the field crews on the About page. */
    remotePatterns: [
      { protocol: "https", hostname: "i.ytimg.com" },
      { protocol: "https", hostname: "assets.cdn.filesafe.space" },
    ],
  },
  /* The AI preview reads the home's photograph and the guide's swatches off
     disk, so they ship with that one function. */
  outputFileTracingIncludes: {
    "/api/customizer/render": ["./public/photos/homes/**/*", "./public/customizer/swatches/**/*"],
  },
  experimental: {
    // Lets listing-card artwork morph into the detail-page hero on navigation.
    viewTransition: true,
  },
  /* The catalogue lives at /listings. It used to live at /homes, and the
     inbound links — indexed pages, printed cards, whatever a previous site
     pointed at — outlive the rename, so the old paths keep resolving. */
  async redirects() {
    return [
      { source: "/homes", destination: "/listings", permanent: true },
      { source: "/homes/:slug", destination: "/listings/:slug", permanent: true },
      // Past projects were renamed from internal names to the model set.
      { source: "/projects/the-bentley", destination: "/projects/g-16-611", permanent: true },
      { source: "/projects/double-section-ranch", destination: "/projects/netr-g-3465", permanent: true },
      { source: "/projects/porch-double-section", destination: "/projects/netr-g-3157", permanent: true },
      // Model search is the listings band on the landing page, not a page.
      { source: "/model-search", destination: "/#listings", permanent: false },
      /* The previous site's pages. Google still crawls them and gets a 404,
         so each goes to the page that answers the same question now. */
      { source: "/contact-us", destination: "/contact", permanent: true },
      { source: "/our-story", destination: "/about", permanent: true },
      { source: "/our-products", destination: "/listings", permanent: true },
      { source: "/custom-modular-homes", destination: "/modular-homes", permanent: true },
      { source: "/storage-sheds", destination: "/rent-to-own", permanent: true },
      { source: "/house-barns", destination: "/rent-to-own", permanent: true },
      /* The production deployment's own vercel.app address serves the whole
         site and can be indexed as a copy of it. Send it to the real one.
         Preview deployments have other hostnames and are untouched. */
      {
        /* Not /api: anything that calls the API at this address keeps working. */
        source: "/:path((?!api/).*)",
        has: [{ type: "host", value: "nerto-website.vercel.app" }],
        destination: "https://www.newenglandrenttoown.com/:path*",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
