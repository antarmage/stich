export interface RiskParams {
  promisedDeliveryDate?: string | null;
  aiEstimatedCompletionDate?: string | null;
  workerEstimatedCompletionDate?: string | null;
  workerUtilizationRate?: number;
  stagesOverdue?: number;
  assignedStaffId?: number | null;
  embroideryComplexity?: string | null;
  currentDate?: Date;
}

export interface RiskResult {
  riskScore: number;
  predictedDelayDays: number;
  riskLevel: "low" | "medium" | "high";
  bottlenecks: string[];
}

export function calculateRiskScore(params: RiskParams): RiskResult {
  const {
    promisedDeliveryDate,
    aiEstimatedCompletionDate,
    workerUtilizationRate = 0.5,
    stagesOverdue = 0,
    assignedStaffId,
    embroideryComplexity = "none",
    currentDate = new Date(),
  } = params;

  let score = 0;
  const bottlenecks: string[] = [];
  let predictedDelayDays = 0;

  if (promisedDeliveryDate) {
    const daysUntilDue = Math.ceil(
      (new Date(promisedDeliveryDate).getTime() - currentDate.getTime()) / 86400000,
    );
    if (daysUntilDue < 0) {
      const overdueDays = Math.abs(daysUntilDue);
      score += Math.min(50, overdueDays * 15);
      predictedDelayDays = overdueDays;
      bottlenecks.push(`Overdue by ${overdueDays} day(s)`);
    } else if (daysUntilDue === 0) {
      score += 30;
      bottlenecks.push("Due today");
    } else if (daysUntilDue <= 2) {
      score += 20;
      bottlenecks.push("Due within 2 days");
    } else if (daysUntilDue <= 5) {
      score += 10;
    }
  }

  if (aiEstimatedCompletionDate && promisedDeliveryDate && aiEstimatedCompletionDate > promisedDeliveryDate) {
    const etaOverDays = Math.ceil(
      (new Date(aiEstimatedCompletionDate).getTime() - new Date(promisedDeliveryDate).getTime()) / 86400000,
    );
    score += Math.min(25, etaOverDays * 5);
    predictedDelayDays = Math.max(predictedDelayDays, etaOverDays);
    bottlenecks.push(`AI ETA exceeds promise by ${etaOverDays} day(s)`);
  }

  if (workerUtilizationRate >= 0.9) {
    score += 20;
    bottlenecks.push("Worker at full capacity");
  } else if (workerUtilizationRate >= 0.7) {
    score += 10;
    bottlenecks.push(`Worker utilization ${Math.round(workerUtilizationRate * 100)}%`);
  }

  if (stagesOverdue > 0) {
    score += Math.min(20, stagesOverdue * 10);
    bottlenecks.push(`${stagesOverdue} stage(s) behind schedule`);
  }

  if (!assignedStaffId) {
    score += 15;
    bottlenecks.push("No staff assigned");
  }

  if (embroideryComplexity === "very_heavy") {
    score += 10;
    bottlenecks.push("Very heavy embroidery backlog risk");
  } else if (embroideryComplexity === "heavy") {
    score += 5;
    bottlenecks.push("Heavy embroidery workload");
  }

  score = Math.min(100, Math.max(0, score));
  const riskLevel = score >= 70 ? "high" : score >= 40 ? "medium" : "low";

  return { riskScore: score, predictedDelayDays, riskLevel, bottlenecks };
}
