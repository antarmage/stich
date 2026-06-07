export interface ETAParams {
  garmentType: string;
  garmentComplexity?: string;
  embroideryComplexity?: string;
  numberOfPieces?: number;
  workerUtilizationRate?: number;
  currentDate?: Date;
}

export interface ETAResult {
  estimatedDays: number;
  estimatedCompletionDate: string;
  confidenceScore: number;
  factors: string[];
  earliestDate: string;
  safeDate: string;
  highRiskDate: string;
}

interface ETAStrategy {
  calculate(params: ETAParams): ETAResult;
}

const GARMENT_BASE_DAYS: Record<string, number> = {
  "simple blouse": 2,
  "blouse": 3,
  "designer blouse": 4,
  "bridal blouse": 7,
  "lehenga": 10,
  "bridal lehenga": 14,
  "anarkali": 6,
  "salwar suit": 5,
  "salwar": 5,
  "saree blouse": 3,
  "saree": 4,
  "sherwani": 8,
  "kurta": 3,
  "kurti": 3,
  "pant": 2,
  "skirt": 3,
  "gown": 8,
  "bridal gown": 12,
  "churidar": 4,
  "dupatta": 2,
  "alteration": 1,
};

function getBaseDays(garmentType: string): { days: number; matched: string } {
  const lower = garmentType.toLowerCase().trim();
  for (const [key, days] of Object.entries(GARMENT_BASE_DAYS)) {
    if (lower.includes(key)) return { days, matched: key };
  }
  return { days: 5, matched: "garment" };
}

const COMPLEXITY_MULTIPLIERS: Record<string, number> = {
  simple: 0.8,
  medium: 1.0,
  complex: 1.4,
  very_complex: 1.8,
};

const EMBROIDERY_ADDITIONS: Record<string, number> = {
  none: 0,
  light: 1,
  medium: 2,
  heavy: 4,
  very_heavy: 6,
};

function isFestivalSeason(date: Date): boolean {
  const month = date.getMonth() + 1;
  return [1, 2, 3, 8, 9, 10, 11].includes(month);
}

function addWorkingDays(startDate: Date, workDays: number): string {
  let count = 0;
  const d = new Date(startDate);
  while (count < workDays) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() !== 0) count++;
  }
  return d.toISOString().slice(0, 10);
}

class RuleBasedETAStrategy implements ETAStrategy {
  calculate(params: ETAParams): ETAResult {
    const {
      garmentType,
      garmentComplexity = "medium",
      embroideryComplexity = "none",
      numberOfPieces = 1,
      workerUtilizationRate = 0.5,
      currentDate = new Date(),
    } = params;

    const factors: string[] = [];
    const { days: baseRaw, matched } = getBaseDays(garmentType);
    let baseDays = baseRaw;
    factors.push(`${matched} base: ${baseDays} day(s)`);

    const complexityMult = COMPLEXITY_MULTIPLIERS[garmentComplexity] ?? 1.0;
    if (complexityMult !== 1.0) {
      baseDays = Math.ceil(baseDays * complexityMult);
      factors.push(`${garmentComplexity} design complexity ×${complexityMult}`);
    }

    const embroideryAdd = EMBROIDERY_ADDITIONS[embroideryComplexity] ?? 0;
    if (embroideryAdd > 0) {
      baseDays += embroideryAdd;
      factors.push(`${embroideryComplexity} embroidery: +${embroideryAdd} day(s)`);
    }

    if (numberOfPieces > 1) {
      const pieceAdj = Math.ceil((numberOfPieces - 1) * 0.3 * baseRaw);
      baseDays += pieceAdj;
      factors.push(`${numberOfPieces} pieces: +${pieceAdj} day(s)`);
    }

    if (workerUtilizationRate > 0.7) {
      const utilizationAdj = Math.ceil(baseDays * 0.2);
      baseDays += utilizationAdj;
      factors.push(`Worker utilization ${Math.round(workerUtilizationRate * 100)}%: +${utilizationAdj} day(s)`);
    }

    let festivalAdj = 0;
    if (isFestivalSeason(currentDate)) {
      festivalAdj = Math.ceil(baseDays * 0.15);
      baseDays += festivalAdj;
      factors.push(`Festival season load: +${festivalAdj} day(s)`);
    }

    let confidence = 87;
    if (embroideryComplexity === "very_heavy") confidence -= 15;
    else if (embroideryComplexity === "heavy") confidence -= 8;
    if (garmentComplexity === "very_complex") confidence -= 10;
    else if (garmentComplexity === "complex") confidence -= 5;
    if (numberOfPieces > 3) confidence -= 5;
    if (workerUtilizationRate > 0.8) confidence -= 10;
    if (festivalAdj > 0) confidence -= 5;
    confidence = Math.max(50, Math.min(95, confidence));

    return {
      estimatedDays: baseDays,
      estimatedCompletionDate: addWorkingDays(currentDate, baseDays),
      confidenceScore: confidence,
      factors,
      earliestDate: addWorkingDays(currentDate, Math.max(1, Math.ceil(baseDays * 0.8))),
      safeDate: addWorkingDays(currentDate, Math.ceil(baseDays * 1.2)),
      highRiskDate: addWorkingDays(currentDate, Math.ceil(baseDays * 1.5)),
    };
  }
}

export function getETAEngine(): ETAStrategy {
  return new RuleBasedETAStrategy();
}
