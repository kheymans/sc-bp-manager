import { Cpu, Crosshair, Shield, Shirt, Pickaxe, Package, Swords, Wrench, type LucideIcon } from "lucide-react";

// Category icons for the browser's square filter buttons and tile fallbacks (keyed by group id).
export const GROUP_ICONS: Record<string, LucideIcon> = {
  components: Cpu,
  shipweapons: Swords,
  fps: Crosshair,
  attachments: Wrench,
  armor: Shield,
  clothing: Shirt,
  mining: Pickaxe,
  other: Package,
};
