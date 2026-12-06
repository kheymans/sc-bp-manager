// Tab registry: add an entry here to add a tab (left rail + optional top tab).
// List renders in the left column; Detail (optional) fills the right. Without Detail, List gets the full width.
import type { ComponentType } from "react";
import { Wrench, Recycle, ListChecks, ScrollText, type LucideIcon } from "lucide-react";
import { BlueprintBrowser } from "@/features/blueprints/components/BlueprintBrowser";
import { BlueprintDetailPane } from "@/features/blueprints/components/BlueprintDetail";
import { MaterialsList, MaterialDetail } from "@/features/materials/components/MaterialsTab";
import { WantedList, WantedShopping } from "@/features/wanted/components/WantedTab";
import { LogsTab } from "@/features/logs/components/LogsTab";

export type TabDef = {
  id: string;
  label: string; // shown in the title "SC-BP MANAGER //LABEL" and as tooltip
  icon: LucideIcon;
  topTab?: boolean; // also shown as BLUEPRINTS / MATERIALS style tab above the list
  List: ComponentType;
  Detail?: ComponentType;
  listWidth?: number; // px
};

export const TABS: TabDef[] = [
  { id: "blueprints", label: "Blueprints", icon: Wrench, topTab: true, List: BlueprintBrowser, Detail: BlueprintDetailPane, listWidth: 420 },
  { id: "materials", label: "Materials", icon: Recycle, topTab: true, List: MaterialsList, Detail: MaterialDetail, listWidth: 420 },
  { id: "wanted", label: "Wanted", icon: ListChecks, List: WantedList, Detail: WantedShopping, listWidth: 420 },
  { id: "logs", label: "Logs", icon: ScrollText, List: LogsTab },
];
