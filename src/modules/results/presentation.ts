import type { CalculationFormulation, CalculationResult, DosageProtocol } from "@/modules/calculator/types";
import type { Medication, MedicationRecord, Formulation } from "@/modules/medication/types";
import type { ProtocolDraft, ClinicalSource } from "@/modules/protocol/types";
import type { SafetyEvaluationResult } from "@/modules/safety/types";
import { formatAge } from "../patient/validation";
import { currentReleaseExpiry } from "../protocol/authority";
import { checkedEncounter } from "../workflow/encounter";
import type {
  ResultInput,
  ResultsViewModel,
  ResultSafetyDisplayStatus,
  ResultIssue,
} from "@/modules/results/types";

export function buildResultsViewModel(input: ResultInput): ResultsViewModel {
  const calculation = input.calculationResult;
  const safety = input.safetyEvaluation;
  const protocol = input.protocol;
  const current = currentReleaseExpiry(protocol) !== null;
  const medication = input.medication;
  const protocolSources = input.protocolSources ?? [];
  const safetyStatus = toSafetyStatus(safety);
  const blockingReasons = [
    ...(!calculation
      ? ["No calculation result is available."]
      : calculation.validationStatus !== "SUCCESS"
        ? calculation.blockingReasons.map((reason) => "Calculation blocked: " + reason.code)
        : []),
    ...(safety?.blockingIssues.map((issue) => issue.message) ?? []),
    ...(!protocol || !current || !isActiveProtocol(protocol)
      ? ["An ACTIVE approved protocol is required."]
      : []),
    ...(!medication || medication.verificationStatus !== "VERIFIED"
      ? ["A VERIFIED medication record is required."]
      : []),
  ];
  const sourceNames = protocol ? protocolSourceNames(protocol, protocolSources) : [];
  if (!checkedEncounter(input))
    blockingReasons.push(
      "No authenticated release and matching encounter safety record. No dose can be displayed.",
    );
  if (!safety || safety.overallStatus !== "APPROVED_FOR_NEXT_STAGE")
    blockingReasons.push("Clinical safety validation has not passed.");
  if (!sourceNames.length) blockingReasons.push("Clinical source traceability is incomplete.");
  const canPrint = Boolean(
    !blockingReasons.length &&
      calculation &&
      calculation.validationStatus === "SUCCESS" &&
      safety &&
      safety.overallStatus === "APPROVED_FOR_NEXT_STAGE" &&
      medication?.verificationStatus === "VERIFIED" &&
      protocol &&
      current &&
      isActiveProtocol(protocol) &&
      sourceNames.length > 0 &&
      safety.blockingIssues.length === 0,
  );
  return {
    patient: {
      reference: input.patient?.reference,
      age: input.patient ? formatAge(input.patient.age) : "Unavailable",
      weight: input.patient ? `${input.patient.weightKg} kg` : undefined,
      height: input.patient?.heightCm === undefined ? undefined : `${input.patient.heightCm} cm`,
    },
    medication: {
      genericName: medication?.genericName,
      brandNames:
        medication && "brandNames" in medication && medication.brandNames.length
          ? medication.brandNames.join(", ")
          : "Unavailable",
      verificationStatus: medication?.verificationStatus,
      formulation: formatFormulation(input.formulation),
      route: formatRoute(input.formulation),
      sources:
        medication && "sourceReferences" in medication
          ? medication.sourceReferences.map((source) => source.sourceName)
          : [],
    },
    calculation: {
      status: calculation?.validationStatus ?? "NOT_EVALUATED",
      dose:
        !canPrint || calculation?.calculatedDoseMg === undefined
          ? undefined
          : `${calculation.calculatedDoseMg} mg`,
      dailyDose:
        !canPrint || calculation?.dailyDoseMg === undefined ? undefined : `${calculation.dailyDoseMg} mg/day`,
      administrationQuantity: canPrint ? administrationQuantity(calculation) : undefined,
      route: formatRoute(input.formulation),
      frequency: canPrint ? protocolFrequency(protocol) : undefined,
      duration: undefined,
      timestamp: calculation?.calculationTimestamp,
      protocolId: calculation?.protocolReference,
      protocolVersion: calculation?.protocolVersion,
    },
    safety: {
      status: !canPrint && safetyStatus === "PASSED" ? "BLOCKED" : safetyStatus,
      blockingIssues: safety?.blockingIssues ?? [],
      warnings: safety?.warnings ?? [],
      missingInformation: safety
        ? [
            ...safety.informationalMessages.filter(
              (issue) => issue.code.includes("MISSING") || issue.code.includes("UNKNOWN"),
            ),
          ]
        : [],
      evaluatedRuleIds: safety?.evaluatedRuleIds ?? [],
      skippedUnverifiedRuleIds: safety?.skippedUnverifiedRuleIds ?? [],
    },
    protocol: {
      id: protocolId(protocol),
      version: protocolVersion(protocol),
      status: !current && protocolStatus(protocol) === "ACTIVE" ? "UNAVAILABLE" : protocolStatus(protocol),
      indication: protocolIndication(protocol),
      sourceNames,
      approvalEvidence:
        current && protocol && "approvalEvidence" in protocol
          ? protocol.approvalEvidence || undefined
          : undefined,
      reviewer:
        current && protocol && "reviewedBy" in protocol ? protocol.reviewedBy || undefined : undefined,
      activationInformation: current && isActiveProtocol(protocol) ? "ACTIVE protocol" : "Not active",
    },
    blockingReasons,
    canPrint,
  };
}

export function canPrintResults(input: ResultInput): boolean {
  return buildResultsViewModel(input).canPrint;
}

function toSafetyStatus(safety: SafetyEvaluationResult | null): ResultSafetyDisplayStatus {
  if (!safety) return "NOT_EVALUATED";
  if (safety.overallStatus === "BLOCKED" || safety.overallStatus === "INCOMPLETE_INFORMATION")
    return "BLOCKED";
  if (safety.overallStatus === "WARNING") return "WARNING";
  return "PASSED";
}
function formatFormulation(formulation: Formulation | CalculationFormulation | null): string | undefined {
  if (!formulation) return undefined;
  const values = [formulation.dosageForm];
  if ("strength" in formulation && formulation.strength) values.push(formulation.strength);
  if ("concentration" in formulation && formulation.concentration) values.push(formulation.concentration);
  return values.join(" · ");
}
function formatRoute(formulation: Formulation | CalculationFormulation | null): string | undefined {
  return formulation?.administrationRoute;
}
function administrationQuantity(calculation: CalculationResult | null): string | undefined {
  if (!calculation) return undefined;
  if (calculation.liquidVolumeMl !== undefined) return `${calculation.liquidVolumeMl} mL`;
  if (calculation.tabletQuantity !== undefined) return `${calculation.tabletQuantity} tablet(s)`;
  return undefined;
}
function protocolFrequency(protocol: ProtocolDraft | DosageProtocol | null): string | undefined {
  return protocol?.frequency?.label;
}
function protocolId(protocol: ProtocolDraft | DosageProtocol | null): string | undefined {
  return protocol?.protocolId;
}
function protocolVersion(protocol: ProtocolDraft | DosageProtocol | null): string | undefined {
  if (!protocol) return undefined;
  return "protocolVersion" in protocol ? protocol.protocolVersion : protocol.version;
}
function protocolStatus(protocol: ProtocolDraft | DosageProtocol | null): string | undefined {
  if (!protocol) return undefined;
  return "lifecycleStatus" in protocol ? protocol.lifecycleStatus : protocol.verificationStatus;
}
function protocolIndication(protocol: ProtocolDraft | DosageProtocol | null): string | undefined {
  return protocol && "indication" in protocol
    ? protocol.indication
    : protocol && "indicationId" in protocol
      ? protocol.indicationId
      : undefined;
}
function isActiveProtocol(protocol: ProtocolDraft | DosageProtocol | null): boolean {
  return Boolean(
    protocol &&
      "lifecycleStatus" in protocol &&
      protocol.lifecycleStatus === "ACTIVE" &&
      "verificationStatus" in protocol &&
      protocol.verificationStatus === "VERIFIED",
  );
}
function protocolSourceNames(
  protocol: ProtocolDraft | DosageProtocol,
  sources: readonly ClinicalSource[],
): string[] {
  if ("sourceIds" in protocol)
    return sources
      .filter((source) => protocol.sourceIds.includes(source.sourceId))
      .map((source) => source.sourceName);
  return protocol.sourceReferences.map((source) => source.sourceName);
}
