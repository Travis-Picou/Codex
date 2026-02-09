import {
  Room,
  ZoneType,
  ZoneAssignment,
  FloorPlan,
} from '../core/types';

/**
 * Scoring weights for zone suitability analysis.
 *
 * Each zone type has preferred characteristics (area range,
 * natural light, adjacency, etc.). Scores are normalized 0–1.
 */
interface ZoneCriteria {
  minArea: number; // square metres
  maxArea: number;
  preferredAdjacent: ZoneType[];
  lightImportance: number; // 0–1
  noiseIsolation: number; // 0–1
}

const ZONE_CRITERIA: Record<ZoneType, ZoneCriteria> = {
  'high-performance': {
    minArea: 8,
    maxArea: 25,
    preferredAdjacent: ['utility', 'transition'],
    lightImportance: 0.9,
    noiseIsolation: 0.8,
  },
  mindfulness: {
    minArea: 6,
    maxArea: 20,
    preferredAdjacent: ['recovery', 'transition'],
    lightImportance: 0.7,
    noiseIsolation: 0.9,
  },
  recovery: {
    minArea: 10,
    maxArea: 30,
    preferredAdjacent: ['mindfulness', 'utility'],
    lightImportance: 0.4,
    noiseIsolation: 0.7,
  },
  social: {
    minArea: 15,
    maxArea: 60,
    preferredAdjacent: ['utility', 'transition'],
    lightImportance: 0.8,
    noiseIsolation: 0.3,
  },
  utility: {
    minArea: 3,
    maxArea: 15,
    preferredAdjacent: ['social', 'high-performance'],
    lightImportance: 0.3,
    noiseIsolation: 0.2,
  },
  transition: {
    minArea: 2,
    maxArea: 10,
    preferredAdjacent: ['social', 'high-performance', 'mindfulness'],
    lightImportance: 0.5,
    noiseIsolation: 0.1,
  },
};

/**
 * Assigns strategic zones to rooms based on spatial characteristics.
 *
 * Uses a greedy scoring algorithm that evaluates each room against
 * all zone types and assigns the highest-scoring match, ensuring
 * diversity across the plan.
 */
export function assignZones(plan: FloorPlan): ZoneAssignment[] {
  const assignments: ZoneAssignment[] = [];
  const usedZones = new Set<ZoneType>();

  // Sort rooms by area (largest first) for stable assignment
  const sortedRooms = [...plan.rooms].sort((a, b) => b.floorArea - a.floorArea);

  for (const room of sortedRooms) {
    let bestZone: ZoneType = 'utility';
    let bestScore = 0;
    let bestRationale = '';

    for (const [zone, criteria] of Object.entries(ZONE_CRITERIA)) {
      const zoneType = zone as ZoneType;
      const { score, rationale } = scoreRoom(room, zoneType, criteria, usedZones);

      if (score > bestScore) {
        bestScore = score;
        bestZone = zoneType;
        bestRationale = rationale;
      }
    }

    usedZones.add(bestZone);
    assignments.push({
      roomId: room.id,
      zone: bestZone,
      score: bestScore,
      rationale: bestRationale,
    });
  }

  return assignments;
}

function scoreRoom(
  room: Room,
  zone: ZoneType,
  criteria: ZoneCriteria,
  usedZones: Set<ZoneType>,
): { score: number; rationale: string } {
  const reasons: string[] = [];
  let score = 0;

  // Area fit
  if (room.floorArea >= criteria.minArea && room.floorArea <= criteria.maxArea) {
    score += 0.4;
    reasons.push(`Area ${room.floorArea.toFixed(1)}m² fits ${zone} range`);
  } else if (room.floorArea < criteria.minArea) {
    const deficit = (criteria.minArea - room.floorArea) / criteria.minArea;
    score += 0.4 * Math.max(0, 1 - deficit);
    reasons.push(`Area slightly below ${zone} minimum`);
  } else {
    const excess = (room.floorArea - criteria.maxArea) / criteria.maxArea;
    score += 0.4 * Math.max(0, 1 - excess * 0.5);
    reasons.push(`Area above ${zone} typical range`);
  }

  // Window count heuristic (openings in walls)
  const hasWindows = room.name.toLowerCase().includes('living') ||
    room.name.toLowerCase().includes('bed') ||
    room.name.toLowerCase().includes('office');
  if (hasWindows) {
    score += 0.2 * criteria.lightImportance;
    reasons.push('Good natural light potential');
  }

  // Diversity bonus for unused zones
  if (!usedZones.has(zone)) {
    score += 0.2;
    reasons.push(`${zone} not yet assigned`);
  }

  // Name heuristic matching
  const nameScore = nameMatchScore(room.name, zone);
  score += 0.2 * nameScore;
  if (nameScore > 0.5) {
    reasons.push(`Room name suggests ${zone} use`);
  }

  return { score: Math.min(score, 1), rationale: reasons.join('; ') };
}

function nameMatchScore(name: string, zone: ZoneType): number {
  const lower = name.toLowerCase();
  const patterns: Record<ZoneType, string[]> = {
    'high-performance': ['office', 'study', 'work', 'desk', 'studio'],
    mindfulness: ['meditation', 'yoga', 'quiet', 'reading', 'nook'],
    recovery: ['bedroom', 'bed', 'master', 'guest', 'sleep'],
    social: ['living', 'family', 'dining', 'great', 'lounge'],
    utility: ['kitchen', 'laundry', 'garage', 'storage', 'pantry', 'bath'],
    transition: ['hall', 'corridor', 'entry', 'foyer', 'stair'],
  };

  const keywords = patterns[zone] ?? [];
  for (const kw of keywords) {
    if (lower.includes(kw)) return 1;
  }
  return 0;
}
