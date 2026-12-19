import { Binary, Blocks, BrainCircuit, DoorOpen, Network, Sigma, type LucideIcon } from 'lucide-react';
import type { LabId } from '../core/types';

export const LAB_ICONS_MAP: Record<LabId, LucideIcon> = {
  math: Sigma,
  data: Binary,
  network: Network,
  cognition: BrainCircuit,
  reality: DoorOpen,
  workshop: Blocks,
};
