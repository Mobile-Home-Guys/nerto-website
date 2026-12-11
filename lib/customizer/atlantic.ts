import type { Palette } from "./types";

/**
 * Champion's Atlantic Homes décor guide — what a buyer can pick on an
 * Atlantic home, read from the "Décor Guide" PDF (Atlantic Homes, "Décor and
 * options as of February 2025"), sent to NERTO and passed on by Jonathan
 * Henderson in December 2026. The PDF itself is kept outside the repo.
 *
 * Every finish below is on the guide under the name the guide gives it, and
 * nothing else is. Each swatch under `public/customizer/swatches/atlantic/`
 * is cropped from the guide's own page; `color` is that crop's median, used
 * only where a flat chip is drawn.
 *
 * The guide prints no prices, so there are none here. It marks some
 * finishes as upgrades (the "Upgrade" siding colours, the upgraded carpet)
 * and says that whether anything else is an upgrade depends on the series,
 * confirmed by the retailer — so `tier` is set only where the guide sets it
 * and the page repeats the guide's own caveat.
 */
const sw = (id: string) => `/customizer/swatches/atlantic/${id}.webp`;

export const ATLANTIC_PALETTE: Palette = {
  name: "Atlantic Homes décor guide",
  read: "Décor and options as of February 2025",
  caveat:
    "Some features are upgrades depending on the series of home. Colors can look different on screen — your final selections are confirmed with NERTO before your order is placed.",
  steps: [
    {
      id: "outside",
      label: "Outside",
      scene: "exterior",
      groups: [
        {
          id: "siding",
          label: "Siding",
          note: "Vinyl Dutch lap. Board and batten or shake siding is optional on Clay, White and Shadow.",
          finishes: [
            { id: "pearl", label: "Pearl", tier: "standard", color: "#F0EADB", swatch: sw("siding-pearl") },
            { id: "white", label: "White", tier: "standard", color: "#F0F0F0", swatch: sw("siding-white"), tag: "Board & batten or shake available" },
            { id: "cypress", label: "Cypress", tier: "standard", color: "#BBBB94", swatch: sw("siding-cypress") },
            { id: "clay", label: "Clay", tier: "standard", color: "#ADA495", swatch: sw("siding-clay"), tag: "Board & batten or shake available" },
            { id: "flint", label: "Flint", tier: "standard", color: "#BEBCBD", swatch: sw("siding-flint") },
            { id: "bayou", label: "Bayou", tier: "upgrade", color: "#49637A", swatch: sw("siding-bayou") },
            { id: "palm", label: "Palm", tier: "upgrade", color: "#7C8E74", swatch: sw("siding-palm") },
            { id: "teak", label: "Teak", tier: "upgrade", color: "#958472", swatch: sw("siding-teak") },
            { id: "shadow", label: "Shadow", tier: "upgrade", color: "#6B6259", swatch: sw("siding-shadow"), tag: "Board & batten or shake available" },
            { id: "hampton-red", label: "Hampton Red", tier: "upgrade", color: "#8C4033", swatch: sw("siding-hampton-red") },
          ],
        },
        {
          id: "shutters",
          label: "Shutters",
          note: "Vinyl.",
          finishes: [
            { id: "white", label: "White", color: "#EEE8E8", swatch: sw("shutters-white") },
            { id: "clay", label: "Clay", color: "#B5A498", swatch: sw("shutters-clay") },
            { id: "gray", label: "Gray", color: "#5B5C60", swatch: sw("shutters-gray") },
            { id: "federal-brown", label: "Federal Brown", color: "#45342C", swatch: sw("shutters-federal-brown") },
            { id: "blue", label: "Blue", color: "#576371", swatch: sw("shutters-blue") },
            { id: "bordeaux", label: "Bordeaux", color: "#89373E", swatch: sw("shutters-bordeaux") },
            { id: "forest-green", label: "Forest Green", color: "#3A4D47", swatch: sw("shutters-forest-green") },
            { id: "black", label: "Black", color: "#2E2D32", swatch: sw("shutters-black") },
          ],
        },
        {
          id: "roof",
          label: "Roof shingles",
          finishes: [
            { id: "black", label: "Black", color: "#3F3B3A", swatch: sw("roof-black") },
            { id: "weatherwood", label: "Weatherwood", color: "#655748", swatch: sw("roof-weatherwood") },
          ],
        },
      ],
    },
    {
      id: "kitchen",
      label: "Kitchen",
      scene: "kitchen",
      groups: [
        {
          id: "cabinets",
          label: "Cabinets",
          finishes: [
            { id: "hickory", label: "Hickory", color: "#C8A77C", swatch: sw("cabinets-hickory") },
            { id: "hawthorne", label: "Hawthorne", color: "#5B4D44", swatch: sw("cabinets-hawthorne") },
            { id: "ozark-shadow", label: "Ozark Shadow", color: "#B1ADA6", swatch: sw("cabinets-ozark-shadow") },
            { id: "antelope", label: "Antelope", color: "#A78866", swatch: sw("cabinets-antelope") },
            { id: "white", label: "White", color: "#E7E7DF", swatch: sw("cabinets-white") },
          ],
        },
        {
          id: "countertops",
          label: "Countertops",
          finishes: [
            { id: "bello-romano", label: "Bello Romano", color: "#B9B1A9", swatch: sw("counters-bello-romano") },
            { id: "pietra-viva", label: "Pietra Viva", color: "#C9BAA7", swatch: sw("counters-pietra-viva") },
            { id: "amaretta-pine", label: "Amaretta Pine", color: "#958168", swatch: sw("counters-amaretta-pine") },
            { id: "continental-walnut", label: "Continental Walnut", color: "#593C28", swatch: sw("counters-continental-walnut") },
            { id: "terrena-soapstone", label: "Terrena Soapstone", color: "#776D6A", swatch: sw("counters-terrena-soapstone") },
            { id: "lakeshore", label: "Lakeshore", color: "#A59B8D", swatch: sw("counters-lakeshore") },
            { id: "aluma-marble", label: "Aluma Marble", color: "#E9E5E3", swatch: sw("counters-aluma-marble") },
          ],
        },
        {
          id: "backsplash",
          label: "Tile backsplash",
          finishes: [
            { id: "marron", label: "Marron", tag: "6×12", color: "#907056", swatch: sw("backsplash-marron") },
            { id: "gris", label: "Gris", tag: "6×12", color: "#A6A29D", swatch: sw("backsplash-gris") },
            { id: "blanco", label: "Blanco", tag: "6×12", color: "#E0DEDA", swatch: sw("backsplash-blanco") },
            { id: "azul", label: "Azul", tag: "6×12", color: "#5C636D", swatch: sw("backsplash-azul") },
            { id: "glossy-white", label: "Glossy White", tag: "3×12", color: "#E6E6E6", swatch: sw("backsplash-glossy-white") },
          ],
        },
      ],
    },
    {
      id: "bath",
      label: "Bathroom",
      scene: "bath",
      groups: [
        {
          id: "shower",
          label: "Shower tile",
          finishes: [
            { id: "dawn", label: "Dawn", tag: "12×24", color: "#D0C9BC", swatch: sw("shower-dawn") },
            { id: "calacatta-gold", label: "Calacatta Gold", tag: "12×24", color: "#F3F3F3", swatch: sw("shower-calacatta-gold") },
            { id: "noir", label: "Noir", tag: "12×24", color: "#4A4645", swatch: sw("shower-noir") },
          ],
        },
      ],
    },
    {
      id: "floors",
      label: "Floors",
      scene: "living",
      groups: [
        {
          id: "carpet",
          label: "Carpet",
          finishes: [
            { id: "forest-havanna", label: "Forest Havanna", tier: "standard", color: "#9B8A79", swatch: sw("carpet-forest-havanna") },
            { id: "encore-terrain", label: "Encore Terrain", tier: "upgrade", color: "#7C6B58", swatch: sw("carpet-encore-terrain") },
          ],
        },
        {
          id: "flooring",
          label: "Linoleum",
          note: "Wood-look. The guide names these by number.",
          finishes: [
            { id: "9632", label: "9632", color: "#807666", swatch: sw("floor-9632") },
            { id: "9656", label: "9656", color: "#937B5B", swatch: sw("floor-9656") },
            { id: "9662", label: "9662", color: "#CECCC6", swatch: sw("floor-9662") },
            { id: "9675", label: "9675", color: "#CCC5B7", swatch: sw("floor-9675") },
            { id: "9665", label: "9665", color: "#837669", swatch: sw("floor-9665") },
          ],
        },
      ],
    },
    {
      id: "walls",
      label: "Walls",
      scene: "bedroom",
      groups: [
        {
          id: "walls",
          label: "Wall covering",
          note: "VOG wall panels, throughout the home.",
          finishes: [
            { id: "eccentric-breeze", label: "Eccentric Breeze", color: "#F1E7DD", swatch: sw("walls-eccentric-breeze") },
            { id: "jurupa-antique", label: "Jurupa Antique", color: "#F5F0E3", swatch: sw("walls-jurupa-antique") },
            { id: "tanso-reef", label: "Tanso Reef", color: "#F8EFE5", swatch: sw("walls-tanso-reef") },
            { id: "cordial-wheat", label: "Cordial Wheat", color: "#E7DBCE", swatch: sw("walls-cordial-wheat") },
            { id: "cool-cedar", label: "Cool Cedar", color: "#4C4A47", swatch: sw("walls-cool-cedar") },
            { id: "weathered-reef", label: "Weathered Reef", color: "#F0E9E4", swatch: sw("walls-weathered-reef") },
            { id: "casper-cashmere", label: "Casper Cashmere", color: "#DCD8CC", swatch: sw("walls-casper-cashmere") },
            { id: "galah-cream", label: "Galah Cream", color: "#A8947C", swatch: sw("walls-galah-cream") },
          ],
        },
        {
          id: "accent",
          label: "Accent wall",
          note: "One feature wall — behind a fireplace, a TV or a vanity. Shown in a room so you can see the look.",
          optional: true,
          finishes: [
            { id: "destin-white", label: "Destin White", color: "#E9E7E2", swatch: sw("accent-destin-white") },
            { id: "pine-lap", label: "Pine Lap", color: "#B98E62", swatch: sw("accent-pine-lap") },
            { id: "thompson", label: "Thompson", color: "#6E665E", swatch: sw("accent-thompson") },
            { id: "barnwood", label: "Barnwood", color: "#5A4436", swatch: sw("accent-barnwood") },
          ],
        },
      ],
    },
  ],
};
