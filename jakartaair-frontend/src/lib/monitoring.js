import { formatConcentration, formatMaeRatio } from "./formatters.js"

function toFiniteNumber(value) {
  if (value === null || value === undefined || value === "") return null
  const num = Number(value)
  return Number.isFinite(num) ? num : null
}

function formatRatioId(num) {
  return formatMaeRatio(num).replace(".", ",")
}

function formatThresholdId(num) {
  return String(num).replace(".", ",")
}

/**
 * Mengevaluasi pemicu banner Monitoring berdasarkan aturan backend:
 * mae_ratio > thresholds.mae_ratio ATAU drift_share > thresholds.drift_share.
 * Menggunakan perbandingan ketat (>) dan tidak pernah menimpa retrain_needed.
 */
export function evaluateMonitoringBanner(data) {
  const driftRows = Array.isArray(data?.drift) ? data.drift : []
  const totalPollutants = driftRows.length
  const driftedCount = driftRows.filter((row) => Boolean(row?.drifted)).length

  const driftShare = toFiniteNumber(data?.drift_share)
  const driftThreshold = toFiniteNumber(data?.thresholds?.drift_share)
  const maeRatio = toFiniteNumber(data?.mae_ratio)
  const maeThreshold = toFiniteNumber(data?.thresholds?.mae_ratio)

  const driftExceeded =
    driftShare !== null && driftThreshold !== null
      ? driftShare > driftThreshold
      : null
  const maeExceeded =
    maeRatio !== null && maeThreshold !== null
      ? maeRatio > maeThreshold
      : null

  let expectedRetrain = null
  if (driftExceeded !== null && maeExceeded !== null) {
    expectedRetrain = driftExceeded || maeExceeded
  } else if (driftExceeded === true || maeExceeded === true) {
    expectedRetrain = true
  }

  const hasBackendRetrain = typeof data?.retrain_needed === "boolean"
  const retrainNeeded = hasBackendRetrain ? data.retrain_needed : null
  const isInconsistent =
    hasBackendRetrain &&
    expectedRetrain !== null &&
    retrainNeeded !== expectedRetrain

  const driftPct = driftShare !== null ? Math.round(driftShare * 100) : null
  const driftThresholdPct =
    driftThreshold !== null ? Math.round(driftThreshold * 100) : null
  const ratioText = maeRatio !== null ? formatRatioId(maeRatio) : null
  const maeThresholdText =
    maeThreshold !== null ? formatThresholdId(maeThreshold) : null

  const driftClause =
    driftPct !== null && driftThresholdPct !== null
      ? totalPollutants > 0
        ? `${driftedCount} dari ${totalPollutants} polutan (${driftPct}%) mengalami drift, ${
            driftExceeded
              ? `melampaui ambang ${driftThresholdPct}%`
              : `belum melampaui ambang ${driftThresholdPct}%`
          }.`
        : `Proporsi drift ${driftPct}% ${
            driftExceeded
              ? `melampaui ambang ${driftThresholdPct}%`
              : `belum melampaui ambang ${driftThresholdPct}%`
          }.`
      : "Data proporsi drift atau ambangnya belum tersedia."

  const maeClause =
    ratioText !== null && maeThresholdText !== null
      ? `Rasio MAE ${ratioText}× ${
          maeExceeded
            ? `melampaui ambang ${maeThresholdText}×`
            : `belum melampaui ambang ${maeThresholdText}×`
        }.`
      : "Data rasio MAE atau ambangnya belum tersedia."

  if (retrainNeeded === null) {
    return {
      tone: "neutral",
      title: "Status rekomendasi belum tersedia",
      description: `${driftClause} ${maeClause}`,
      driftExceeded,
      maeExceeded,
      isInconsistent: false,
      retrainNeeded: null,
    }
  }

  if (isInconsistent) {
    return {
      tone: retrainNeeded ? "warning" : "normal",
      title: retrainNeeded
        ? "Latih ulang disarankan (perlu ditinjau)"
        : "Model stabil (perlu ditinjau)",
      description: `Status rekomendasi backend tidak selaras dengan perbandingan metrik terhadap ambang yang tersedia sehingga perlu ditinjau. ${driftClause} ${maeClause}`,
      driftExceeded,
      maeExceeded,
      isInconsistent: true,
      retrainNeeded,
    }
  }

  if (driftExceeded === true && maeExceeded !== true) {
    const maeAffirmation =
      ratioText !== null && maeThresholdText !== null
        ? `Rasio MAE ${ratioText}× belum melampaui ambang ${maeThresholdText}×.`
        : "Rasio MAE belum melampaui ambang atau datanya tidak tersedia."
    return {
      tone: "warning",
      title: "Perubahan pola data terdeteksi",
      description: `${driftClause} ${maeAffirmation} Tinjau perubahan data polutan dan evaluasi kebutuhan latih ulang.`,
      driftExceeded,
      maeExceeded,
      isInconsistent: false,
      retrainNeeded,
    }
  }

  if (maeExceeded === true && driftExceeded !== true) {
    const driftAffirmation =
      driftPct !== null && driftThresholdPct !== null
        ? `Proporsi drift ${driftPct}% belum melampaui ambang ${driftThresholdPct}%.`
        : ""
    return {
      tone: "warning",
      title: "Galat prediksi meningkat",
      description: `${maeClause}${
        driftAffirmation ? ` ${driftAffirmation}` : ""
      } Lakukan evaluasi performa model dan pertimbangkan latih ulang.`,
      driftExceeded,
      maeExceeded,
      isInconsistent: false,
      retrainNeeded,
    }
  }

  if (driftExceeded === true && maeExceeded === true) {
    return {
      tone: "warning",
      title: "Prioritaskan evaluasi dan latih ulang",
      description: `${driftClause} ${maeClause} Kedua indikator melampaui ambang; prioritaskan evaluasi model dan latih ulang.`,
      driftExceeded,
      maeExceeded,
      isInconsistent: false,
      retrainNeeded,
    }
  }

  return {
    tone: retrainNeeded ? "warning" : "normal",
    title: retrainNeeded ? "Latih ulang disarankan" : "Model stabil",
    description: `${driftClause} ${maeClause}`,
    driftExceeded,
    maeExceeded,
    isInconsistent: false,
    retrainNeeded,
  }
}

/**
 * Menormalkan ringkasan ledger prakiraan operasional dari /monitoring
 * dan memastikan MAE 0 (ketika sudah ada evaluasi) tidak tertukar dengan
 * kondisi belum ada evaluasi (null / evaluated_count === 0).
 */
export function extractOperationalSummary(operationalForecasts) {
  if (!operationalForecasts || typeof operationalForecasts !== "object") {
    return {
      available: false,
      issuedCount: null,
      evaluatedCount: null,
      pendingCount: null,
      maeDisplay: "Belum tersedia",
      hasEvaluatedMae: false,
      statusText: null,
      latestIssued: null,
    }
  }

  const issuedCount =
    operationalForecasts.operational_issued_count ??
    operationalForecasts.total_issued ??
    null
  const evaluatedCount =
    operationalForecasts.operational_evaluated_count ??
    operationalForecasts.evaluated_count ??
    null
  const pendingCount =
    operationalForecasts.operational_pending_count ??
    operationalForecasts.pending_count ??
    null

  const rawMae =
    operationalForecasts.operational_mean_abs_error !== undefined
      ? operationalForecasts.operational_mean_abs_error
      : operationalForecasts.mean_abs_error

  const numericEvalCount =
    evaluatedCount !== null && evaluatedCount !== undefined
      ? Number(evaluatedCount)
      : null
  const numericMae =
    rawMae !== null && rawMae !== undefined && rawMae !== ""
      ? Number(rawMae)
      : null

  const hasEvaluatedCount =
    numericEvalCount === null ||
    (Number.isFinite(numericEvalCount) && numericEvalCount > 0)
  const hasEvaluatedMae =
    hasEvaluatedCount && numericMae !== null && Number.isFinite(numericMae)

  return {
    available: true,
    issuedCount,
    evaluatedCount,
    pendingCount,
    maeDisplay: hasEvaluatedMae
      ? `${formatConcentration(numericMae)} µg/m³`
      : "Belum tersedia",
    hasEvaluatedMae,
    statusText: operationalForecasts.operational_evaluation_status || null,
    latestIssued: operationalForecasts.latest_issued || null,
  }
}
