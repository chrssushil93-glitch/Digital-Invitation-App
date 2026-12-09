import {
  Bell, Cake, CalendarDays, Camera, Car, Clock, Crown, Flower2, Gem, Gift, Heart, Leaf, Mail, MapPin, Moon, Music,
  PartyPopper, Phone, Shirt, Sun, UtensilsCrossed, Wine, type LucideIcon,
} from "lucide-react";
import { ICONS, type IconName } from "@/lib/icons";
import type { IconId } from "@/lib/cardart";

/** The site's own occasion icons where it has one (they follow the motifs on the cards), line icons for the rest. */
const OWN: Partial<Record<IconId, IconName>> = { star: "star", sparkles: "sparkle" };
const LINE: Partial<Record<IconId, LucideIcon>> = {
  heart: Heart, ring: Gem, crown: Crown, cake: Cake, gift: Gift, music: Music, camera: Camera, pin: MapPin,
  calendar: CalendarDays, clock: Clock, dinner: UtensilsCrossed, drinks: Wine, sun: Sun, moon: Moon, flower: Flower2,
  leaf: Leaf, bell: Bell, car: Car, phone: Phone, mail: Mail, dress: Shirt, popper: PartyPopper,
};

/**
 * An icon placed on a card (lib/cardart.ts ICON_IDS), drawn as a line on a 24 × 24 grid in the colour of
 * the text around it, so it scales with its element and follows the colour the host picks.
 */
export default function CardIcon({ k, sw = 1.6, className = "cicon" }: { k: IconId; sw?: number; className?: string }) {
  const Line = LINE[k];
  if (Line) return <Line className={className} strokeWidth={sw} aria-hidden="true" focusable="false" />;
  const own = OWN[k] ?? (k in ICONS ? (k as IconName) : "star");
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true" focusable="false" dangerouslySetInnerHTML={{ __html: ICONS[own] }} />
  );
}
