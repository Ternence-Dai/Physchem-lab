const UNIT_REVIEW_REGISTRY = Object.freeze({
  k13: Object.freeze({
    k: Object.freeze({
      label: "本征活性 k",
      status: "not_specified_requires_review",
      warning: "单位未提供 · 待核验",
      reason: "实验目录未声明本征活性 k 的单位；不得默认按无量纲处理。"
    })
  }),
  k27: Object.freeze({
    A: Object.freeze({
      label: "吸收强度 A",
      status: "not_specified_requires_review",
      warning: "单位未提供 · 待核验",
      reason: "实验目录未声明吸收强度 A 的单位；不得默认按无量纲处理。"
    })
  })
});

function denseStringArray(value, maxLength) {
  if (!Array.isArray(value) || value.length > maxLength) return null;
  try {
    const keys = Reflect.ownKeys(value);
    if (keys.length !== value.length + 1) return null;
    const result = [];
    for (let index = 0; index < value.length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || !descriptor.enumerable ||
          !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
          typeof descriptor.value !== "string") return null;
      result.push(descriptor.value);
    }
    return result;
  } catch {
    return null;
  }
}

/** Missing units remain missing; this registry supplies disclosure only. */
export function getParameterUnitReview(experimentId, parameterKey) {
  const record = UNIT_REVIEW_REGISTRY[String(experimentId || "")];
  const entry = record && record[String(parameterKey || "")];
  return entry ? { key: String(parameterKey), ...entry } : null;
}

export function listParameterUnitReview(experimentId) {
  const record = UNIT_REVIEW_REGISTRY[String(experimentId || "")];
  if (!record) return [];
  return Object.keys(record).sort().map(key => getParameterUnitReview(experimentId, key));
}

/** Snapshot the exact unresolved keys at save time; null means none are flagged. */
export function createParameterUnitReviewSnapshot(experimentId) {
  const unresolvedKeys = listParameterUnitReview(experimentId).map(entry => entry.key);
  return unresolvedKeys.length ? { schemaVersion: 1, unresolvedKeys } : null;
}

/** Only exact unresolved keys in the evidence registry are valid archive metadata. */
export function validateParameterUnitReviewSnapshot(experimentId, snapshot) {
  if (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot)) return false;

  let schemaVersionDescriptor;
  let unresolvedKeysDescriptor;
  try {
    const prototype = Object.getPrototypeOf(snapshot);
    if (prototype !== Object.prototype && prototype !== null) return false;

    const fields = Reflect.ownKeys(snapshot);
    if (fields.length !== 2 ||
        fields.some(key => typeof key !== "string" ||
          (key !== "schemaVersion" && key !== "unresolvedKeys"))) return false;

    schemaVersionDescriptor = Object.getOwnPropertyDescriptor(snapshot, "schemaVersion");
    unresolvedKeysDescriptor = Object.getOwnPropertyDescriptor(snapshot, "unresolvedKeys");
  } catch {
    return false;
  }

  // Archive metadata is data, not executable caller logic. Never invoke getters
  // while validating a record that may have come from an imported archive.
  for (const descriptor of [schemaVersionDescriptor, unresolvedKeysDescriptor]) {
    if (!descriptor || !descriptor.enumerable ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value")) return false;
  }
  if (schemaVersionDescriptor.value !== 1) return false;

  const actual = denseStringArray(unresolvedKeysDescriptor.value, 4);
  if (!actual || !actual.length) return false;
  const expected = listParameterUnitReview(experimentId).map(entry => entry.key);
  return actual.length === expected.length &&
    actual.every((key, index) => key === expected[index]);
}
