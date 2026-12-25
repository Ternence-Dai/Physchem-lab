const MAX_RECORDS = 100;
const MAX_NOTE_LENGTH = 2000;
const MAX_RESULTS = 30;
const MAX_PARAMETERS = 20;

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

const EVIDENCE_TEXT_LIMITS = Object.freeze({
  catalogueSource: 80,
  formulaReferenceStatus: 48,
  formulaReferenceLabel: 240,
  assumptionsStatus: 48,
  assumptionsLabel: 240,
  independentBenchmarkStatus: 48,
  benchmarkLabel: 240,
  measuredDatasetStatus: 48,
  measuredDatasetLabel: 240,
  verificationScopeLabel: 320
});

function normalizeEvidenceSnapshot(row) {
  const snapshot = {};
  for (const [key, limit] of Object.entries(EVIDENCE_TEXT_LIMITS)) {
    const value = row[key];
    if (value === undefined || value === null) {
      snapshot[key] = "";
      continue;
    }
    if (typeof value !== "string" || value.length > limit || /[\\x00-\\x1f\\x7f]/.test(value)) {
      return null;
    }
    snapshot[key] = value.trim();
  }
  return snapshot;
}

function normalizeNotebookRecords(value) {
  if (!Array.isArray(value)) return [];
  const records = [];
  const ids = new Set();
  for (const row of value) {
    if (!isRecord(row)) continue;
    const id = row.id;
    const idKey = typeof id === "number" && Number.isSafeInteger(id) && id > 0
      ? String(id)
      : typeof id === "string" && id.trim() && id.length <= 80
        ? id.trim()
        : "";
    if (!idKey || ids.has(idKey)) continue;
    if (typeof row.experimentId !== "string" || !row.experimentId.trim() || row.experimentId.length > 40) continue;
    if (typeof row.experimentName !== "string" || !row.experimentName.trim() || row.experimentName.length > 120) continue;
    if (typeof row.note !== "string" || !row.note.trim() || row.note.length > MAX_NOTE_LENGTH) continue;
    if (typeof row.createdAt !== "string" || !Number.isFinite(Date.parse(row.createdAt))) continue;
    if (!Array.isArray(row.results) || row.results.length > MAX_RESULTS) continue;

    const results = [];
    let valid = true;
    for (const item of row.results) {
      if (!isRecord(item) || typeof item.label !== "string" || !item.label.trim() || item.label.length > 120 ||
          typeof item.display !== "string" || !item.display.trim() || item.display.length > 80 ||
          typeof item.unit !== "string" || item.unit.length > 32) {
        valid = false;
        break;
      }
      if (item.value !== undefined && (typeof item.value !== "number" || !Number.isFinite(item.value))) {
        valid = false;
        break;
      }
      const normalizedResult = { label: item.label.trim(), display: item.display, unit: item.unit };
      if (item.value !== undefined) normalizedResult.value = item.value;
      results.push(normalizedResult);
    }
    if (!valid) continue;

    const modelId = row.modelId === undefined || row.modelId === null
      ? ""
      : typeof row.modelId === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(row.modelId)
        ? row.modelId
        : null;
    const modelVersion = row.modelVersion === undefined || row.modelVersion === null
      ? ""
      : typeof row.modelVersion === "string" && row.modelVersion.length <= 40
        ? row.modelVersion
        : null;
    const assumptions = row.assumptions === undefined || row.assumptions === null
      ? ""
      : typeof row.assumptions === "string" && row.assumptions.length <= MAX_NOTE_LENGTH
        ? row.assumptions
        : null;
    const equation = row.equation === undefined || row.equation === null
      ? ""
      : typeof row.equation === "string" && row.equation.length <= 300
        ? row.equation
        : null;
    if (modelId === null || modelVersion === null || assumptions === null || equation === null) continue;
    const evidenceSnapshot = normalizeEvidenceSnapshot(row);
    if (!evidenceSnapshot) continue;

    const parameters = [];
    if (row.parameters !== undefined) {
      if (!Array.isArray(row.parameters) || row.parameters.length > MAX_PARAMETERS) continue;
      const parameterKeys = new Set();
      for (const item of row.parameters) {
        if (!isRecord(item) ||
            typeof item.key !== "string" || !/^[a-zA-Z][a-zA-Z0-9_-]{0,79}$/.test(item.key) ||
            parameterKeys.has(item.key) ||
            typeof item.label !== "string" || !item.label.trim() || item.label.length > 120 ||
            typeof item.value !== "number" || !Number.isFinite(item.value) ||
            typeof item.unit !== "string" || item.unit.length > 32) {
          valid = false;
          break;
        }
        parameterKeys.add(item.key);
        parameters.push({
          key: item.key,
          label: item.label.trim(),
          value: item.value,
          unit: item.unit
        });
      }
    }
    if (!valid) continue;

    ids.add(idKey);
    records.push({
      id,
      experimentId: row.experimentId.trim(),
      experimentName: row.experimentName.trim(),
      note: row.note.trim(),
      createdAt: new Date(row.createdAt).toISOString(),
      modelId,
      modelVersion,
      equation,
      assumptions,
      ...evidenceSnapshot,
      parameters,
      results
    });
    if (records.length >= MAX_RECORDS) break;
  }
  return records;
}

function assertNotebookStore(value) {
  if (value === null || value === undefined || value === "") return [];
  if (!Array.isArray(value)) {
    throw new Error("本机实验记录存储格式异常；为保护现有数据，已停止写入");
  }
  if (value.length > MAX_RECORDS) {
    throw new Error("本机实验记录数量异常；为保护现有数据，已停止写入");
  }
  return value;
}

function createNotebookRecord(input) {
  if (!isRecord(input)) throw new Error("实验记录格式无效");
  const record = normalizeNotebookRecords([input])[0];
  if (!record) throw new Error("实验记录内容不完整或超出本机保存限制");
  return record;
}

module.exports = {
  normalizeNotebookRecords,
  createNotebookRecord,
  assertNotebookStore,
  MAX_RECORDS,
  MAX_NOTE_LENGTH,
  MAX_PARAMETERS,
  EVIDENCE_TEXT_LIMITS
};
