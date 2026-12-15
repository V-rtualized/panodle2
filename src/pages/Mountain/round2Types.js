import {
  ArrowUpDown,
  ChevronsUpDown,
  Grid3x3,
  HelpCircle,
  LayoutGrid,
  ListChecks,
  MapPin,
  Waypoints
} from 'lucide-react'

// Both trail games ("from A to B" and "build a trail by a rule") show as
// one game, Trail blazer.
const TRAIL_BLAZER = { name: 'Trail blazer', icon: Waypoints }

/** Each round 2 game type's name and icon, for the archive. */
export const ROUND2_TYPES = {
  trail: TRAIL_BLAZER,
  nameAll: { name: 'Names', icon: ListChecks },
  findIt: { name: 'Find it', icon: MapPin },
  mysteryTrail: { name: 'Mystery trail', icon: HelpCircle },
  buildTrail: TRAIL_BLAZER,
  order: { name: 'Order', icon: ArrowUpDown },
  groups: { name: 'Groups', icon: LayoutGrid },
  crossword: { name: 'Crossword', icon: Grid3x3 },
  higherLower: { name: 'Higher or lower', icon: ChevronsUpDown }
}
