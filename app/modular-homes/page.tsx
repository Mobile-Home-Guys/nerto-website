import { HomeTypePage, homeTypeMetadata } from "@/components/home-type-page";

/* One of the four "homes by type" pages — see `lib/home-types.ts`. */
export const metadata = homeTypeMetadata("modular");

export default function Page() {
  return <HomeTypePage bucket="modular" />;
}
