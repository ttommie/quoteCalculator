/**
 * How each job looks in the picker (icon) and the quick sizes offered under the
 * size box, so most jobs need no typing. Sizes are in the job's own unit.
 */
import {
  Car, Footprints, Square, LayoutGrid, Waves, Warehouse, House, BrickWall, PaintRoller,
  Rows3, Rows4, Fence, Triangle, Droplets,
} from 'lucide-react';

export const JOB_ICONS = {
  driveway: Car,
  sidewalk: Footprints,
  patio: Square,
  pavers: LayoutGrid,
  'pool-deck': Waves,
  'garage-floor': Warehouse,
  'house-vinyl': House,
  'house-brick': BrickWall,
  'house-stucco': PaintRoller,
  'deck-wood': Rows3,
  'deck-composite': Rows4,
  'fence-wood': Fence,
  'fence-vinyl': Fence,
  roof: Triangle,
  gutters: Droplets,
};

const HOUSE = [
  { size: 1500, label: '1,500' },
  { size: 2000, label: '2,000' },
  { size: 2500, label: '2,500' },
  { size: 3000, label: '3,000' },
];
const RUN = [
  { size: 100, label: '100 ft' },
  { size: 150, label: '150 ft' },
  { size: 200, label: '200 ft' },
];

export const QUICK_SIZES = {
  driveway: [
    { size: 300, label: '1 car' },
    { size: 600, label: '2 car' },
    { size: 900, label: '3 car' },
  ],
  sidewalk: [
    { size: 50, label: '50' },
    { size: 100, label: '100' },
    { size: 150, label: '150' },
  ],
  patio: [
    { size: 200, label: '200' },
    { size: 300, label: '300' },
    { size: 400, label: '400' },
  ],
  pavers: [
    { size: 200, label: '200' },
    { size: 300, label: '300' },
    { size: 500, label: '500' },
  ],
  'pool-deck': [
    { size: 500, label: '500' },
    { size: 800, label: '800' },
    { size: 1200, label: '1,200' },
  ],
  'garage-floor': [
    { size: 250, label: '1 car' },
    { size: 400, label: '2 car' },
    { size: 600, label: '3 car' },
  ],
  'house-vinyl': HOUSE,
  'house-brick': HOUSE,
  'house-stucco': HOUSE,
  'deck-wood': [
    { size: 200, label: '200' },
    { size: 300, label: '300' },
    { size: 400, label: '400' },
  ],
  'deck-composite': [
    { size: 200, label: '200' },
    { size: 300, label: '300' },
    { size: 400, label: '400' },
  ],
  'fence-wood': RUN,
  'fence-vinyl': RUN,
  roof: HOUSE,
  gutters: RUN,
};
