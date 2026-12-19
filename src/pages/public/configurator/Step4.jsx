import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { H2H_FLYERS_ESTIMATE_NOTE, H2H_HOURLY_RATE_EUR, H2H_TRAVEL_NOTE, calculateHandToHandPricing, describeHandToHandCalculation, handToHandNeedsTravel, handToHandOperatorHours, handToHandStartComuni, formatFlyersRange } from "../../../lib/pricing/handToHandPricing.js";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { C, F, x, w, j, T, z, R } from "../../../lib/constants.js";
import KpiTooltip from "../../../components/ui/KpiTooltip.jsx";
import { useIsMobile } from "../../../hooks/useIsMobile.js";
import { AnimatePresence, motion } from "framer-motion";
import { submitPublicCampaign, AUTH_EXPIRED_MESSAGE, clearExpiredSupabaseSession, ensureRestSessionFromSdk, getStoredSupabaseSession, hasSupabaseConfig, isAuthTokenExpiredError, isStoredSupabaseSessionExpired, saveCampaign } from "../../../lib/supabaseClient.js";
import { CAMPAIGN_SAVE_SLOW_MESSAGE, CAMPAIGN_SAVE_SLOW_NOTICE_MS, isCampaignSaveTimeout, withCampaignSaveTimeout } from "../../../lib/campaignSaveTimeout.js";
import { campaignRequestSignature, createRequestKeyStore } from "../../../lib/requestIdempotency.js";
import { buildExtraServicesById, buildExtraServicesRegistry, buildOptionalExtras, buildSvcCommercial, normalizeSelectedExtras } from "../../../lib/extraServicesRegistry.js";
import { calculatePrintPrice } from "../../../lib/pricing/printPricing.js";
import { BUSINESS_DELIVERY_METHODS, BUSINESS_MATERIAL_LOCATIONS, BUSINESS_OBJECTIVES, BUSINESS_PROOF_OPTIONS, BUSINESS_RECIPIENTS, businessCategoryLabel, businessOptionLabel, calculateBusinessMaterials, calculateBusinessOperationalPlan } from "../../../lib/business/business-config.js";
import { formatAreaKm2, formatNumber, formatPaperWeight } from "../../../lib/utils/format.js";
import { formatCoverageProportion } from "../../../lib/step2/buildStep2ViewModel.js";
import { Step4MultiZoneSummary } from "./step4/Step4MultiZoneSummary.jsx";
import { buildMultiZoneCampaignZonesPayload, buildMultiZoneDistributionZones, buildMultiZoneMetadata, buildPointOfSalePricing, flattenMultiZoneAllocation, summarizeCampaignZones, getCampaignMunicipalityNames } from "../../../lib/step2/campaignZonesModel.js";
import { buildMultiPvTerritoryPlan } from "../../../lib/step2/multiPvTerritoryPlan.js";
import { getServiceAccent } from "../../../lib/services/service-config.js";
import { getZoneFullCoverageFlyers } from "../../../lib/doorToDoorCoverage.js";
import { MONTHS_SHORT, QUOTE_PRICES } from "../../../lib/appConstants.js";
import { NavButton } from "../../../components/NavButton.jsx";
import { downloadQuotePdf } from "../../../lib/pdf/generateQuotePdf.js";
import { S2_CITIES, S2_ZONES } from "../../../lib/step2/s2Constants.js";
import { SERVICE_META } from "../../../lib/services/serviceMeta.js";
import { Step1Icon } from "../../../components/Step1Icon.jsx";
import { Step4ExtrasPanel } from "./step4/Step4ExtrasPanel.jsx";
import { Step4PricingSummaryPanel } from "./step4/Step4PricingSummaryPanel.jsx";
import { Step4CampaignActionsPanel } from "./step4/Step4CampaignActionsPanel.jsx";
import Step4FeasibilityCard from "./step4/Step4FeasibilityCard.jsx";
import { buildCampaignTerritoryContext, formatServiceLabel } from "../../../lib/feasibility/entryPoint.js";
import { Step4PlanningPanel } from "./step4/Step4PlanningPanel.jsx";
import { Step4TechnicalAnalysisPanel } from "./step4/Step4TechnicalAnalysisPanel.jsx";
import { truthfulSourceLabel } from "../../../lib/step2/truthfulSourceLabel.js";
import { useCliente } from "../../../hooks/useCliente.js";
import { calculateQuotePricing, formatQuoteCurrency, resolveQuoteQuantity } from "../../../lib/quotePricing.js";
import { resolveConfiguratorDistributionZones } from "../../../lib/pricing/resolveConfiguratorDistributionZones.js";
import { withAllocationForQuantity } from "../../../lib/pricing/rescaleZonesAllocation.js";
import { URGENCY_SURCHARGE_PCT } from "../../../lib/pricing/distributionPricing.js";
import { buildQuoteVatSummary } from "../../../lib/pricing/quoteVatSummary.js";
import { computeGraphicEstimate, GRAPHIC_SERVICE_PRICE } from "../../../lib/pricing/graphicPricing.js";
import { SUPPORT_EMAIL, SUPPORT_WHATSAPP } from "../../../lib/contactConfig.js";
import { trackQuoteCompleted } from "../../../lib/analytics/siteEvents.js";
import { logError, ERROR_CATEGORIES, ERROR_SEVERITY } from "../../../lib/monitoring/errorLog.js";
import { buildQuoteAssistantStep4Context } from "../../../ai/context/buildQuoteAssistantContext.js";
import { familiesWeightedCoverage } from "../../../lib/step2/familiesCoverage.js";
import { averageUnitPrice, resolveQuoteStatus } from "../../../lib/quoteStatus.js";
import { countTerritories, territoryTypeLabel } from "../../../lib/step2/territoryCounts.js";
import { UNIQUE_HOUSEHOLDS_NOT_DETERMINABLE_LABEL } from "../../../lib/step2/uniqueHouseholds.js";
import { estimateCampaignPersons } from "../../../lib/step4/personsEstimate.js";
// Altri import se necessari verranno aggiunti nel prossimo step

import { buildOnProjectPayload, businessMissingAnswers } from "../../../lib/business/businessOnProject.js";
import { Step4BusinessRequest } from "./step4/Step4BusinessRequest.jsx";
import { ISTAT_HOUSEHOLDS_SHORT } from "../../../lib/istatCitation.js";
// Regola 2026-11-22: quando le famiglie sono ricavate dal fabbisogno non si
// presentano come dato ISTAT.
const FAMILIES_ESTIMATE_SOURCE_LABEL = "Stima dal fabbisogno operativo (dato ISTAT non coerente con l'area)";

export function Step4({
  data,
  setData,
  onBack,
  onNav,
  onHome,
  onCampaignSaved,
  onAssistantContextChange
}) {
  const isMobile = useIsMobile();
  const [sent, setSent] = useState(false);
  const [savingCampaign, setSavingCampaign] = useState(false);
  const campaignSaveInFlightRef = useRef(false);
  // Chiavi di idempotenza (P2): una per "Conferma", una per "Invia via email".
  const confirmRequestKeysRef = useRef(null);
  if (!confirmRequestKeysRef.current) confirmRequestKeysRef.current = createRequestKeyStore();
  const emailRequestKeysRef = useRef(null);
  if (!emailRequestKeysRef.current) emailRequestKeysRef.current = createRequestKeyStore();
  const { cliente } = useCliente();
  const [clientForm, setClientForm] = useState({ nome: cliente?.nome || '', email: cliente?.email || '', telefono: cliente?.telefono || '', azienda: cliente?.company_name || '' });
  const [campaignSaveError, setCampaignSaveError] = useState(null);
  const [showLoginRequired, setShowLoginRequired] = useState(false);
  const [savedCampaign, setSavedCampaign] = useState(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState("");
  const [showTechPanel, setShowTechPanel] = useState(false);
  const [showStep4Zones, setShowStep4Zones] = useState(false);
  const [techSections, setTechSections] = useState({});
  const [activeDemoId, setActiveDemoId] = useState(null);
  const toggleTech = key => setTechSections(p => ({
    ...p,
    [key]: !p[key]
  }));
  const [confirmSyncStatus, setConfirmSyncStatus] = useState("");
  const [saveSlowNotice, setSaveSlowNotice] = useState(null);
  const [returnFromLogin, setReturnFromLogin] = useState(() => localStorage.getItem("volantinipro_return_to") === "step4" && localStorage.getItem("volantinipro_pending_action") === "confirm_campaign");
  const svcType = data.type || "d2d";
  const isQuick = data.quickSource === "quick_quote";
  // FASE 1 MULTI-ZONE: con 2+ campaignZones quantita', prezzo, KPI e payload
  // derivano da TUTTE le zone (prima: solo dalla zona attiva, le altre erano
  // scartate in silenzio). Con una sola zona isMultiZoneQuote e' false e ogni
  // valore sotto resta identico al contratto single-zone di produzione.
  const rawMultiZoneSummary = useMemo(() => summarizeCampaignZones(data.campaignZones), [data.campaignZones]);
  const multiPvPlan = useMemo(() => rawMultiZoneSummary.isMultiZone
    ? buildMultiPvTerritoryPlan(rawMultiZoneSummary, data.multiPvManualOwners || {})
    : null, [rawMultiZoneSummary, data.multiPvManualOwners]);
  const multiZoneSummary = useMemo(() => !multiPvPlan ? rawMultiZoneSummary : {
    ...rawMultiZoneSummary,
    territoryPlan: multiPvPlan,
    totalFamilies: multiPvPlan.ready ? multiPvPlan.totalFamilies : null,
    totalPopulation: null,
    totalRequiredFlyers: multiPvPlan.ready ? Math.ceil(multiPvPlan.totalFamilies * 1.1) : null,
    capacityDeduplicated: multiPvPlan.ready,
    capacityStatus: multiPvPlan.ready ? 'unique_union_estimate' : 'territory_data_unavailable',
  }, [rawMultiZoneSummary, multiPvPlan]);
  const isMultiZoneQuote = !isQuick && svcType === "d2d" && multiZoneSummary.isMultiZone;
  // Keep the unavailable state explicit when the canonical union cannot be
  // computed; never display a summed (double-counted) household estimate.
  const uniqueFamiliesUndetermined = isMultiZoneQuote && !multiPvPlan?.ready;
  // FASE 2: prezzo distribuzione per punto vendita dallo stesso motore della campagna.
  const multiZonePosPricing = useMemo(() => isMultiZoneQuote ? buildPointOfSalePricing(multiZoneSummary) : null, [isMultiZoneQuote, multiZoneSummary]);
  const multiZoneUnsupported = !isQuick && svcType !== "d2d" && multiZoneSummary.isMultiZone;
  const cfg = SERVICE_META[svcType] || SERVICE_META.d2d;
  const col = cfg.color;
  const sectionAccent = getServiceAccent(svcType);
  const tLabel = {
    d2d: "Door to Door",
    h2h: "Hand to Hand",
    b2b: "Distribuzione presso attività e aziende"
  }[svcType] || "N/D";
  // HOTFIX PV SUPERSTITE: con un solo PV configurato campaignZones[0] e'
  // canonico per quantita', decisione di copertura, fabbisogno e input di
  // distribuzione. Dopo l'eliminazione degli altri PV i mirror top-level
  // (flyerQuantity/qty, fullCoverageFlyers, zonesAllocation) possono ancora
  // appartenere al PV eliminato fino al prossimo "Continua" di Step2. Senza
  // campaignZones configurate resta il percorso legacy invariato.
  const singlePointOfSale = !isQuick && svcType === "d2d" && multiZoneSummary.zoneCount === 1 && multiZoneSummary.allZonesReady && multiZoneSummary.zones[0].quantity > 0 ? multiZoneSummary.zones[0] : null;
  const quoteCoverageSource = singlePointOfSale ? {
    coverageDecision: singlePointOfSale.source.coverageDecision,
    fullCoverageFlyers: singlePointOfSale.requiredFlyers
  } : data;
  const rawFlyerQty = singlePointOfSale ? singlePointOfSale.quantity : resolveQuoteQuantity(data);
  const flyerQty = isMultiZoneQuote ? multiZoneSummary.totalQuantity : (quoteCoverageSource.coverageDecision === "increase" || quoteCoverageSource.coverageDecision === "useRecommended") && quoteCoverageSource.fullCoverageFlyers != null && rawFlyerQty != null ? Math.max(rawFlyerQty, Number(quoteCoverageSource.fullCoverageFlyers)) : rawFlyerQty;
  // Stesso input del resolver usato per ogni PV in buildMultiZoneDistributionZones.
  const singlePointOfSaleDistributionInput = singlePointOfSale ? {
    selectedComuni: singlePointOfSale.source.selectedComuni || singlePointOfSale.source.selectedMunicipalities || [],
    zonesAllocation: singlePointOfSale.allocation,
    cityName: singlePointOfSale.source.cityName,
    searchedLocation: singlePointOfSale.source.addressLabel || null
  } : null;
  const pricePerThousand = QUOTE_PRICES[svcType] || 18.5;
  // Hand to Hand: tariffa oraria per operatore (handToHandPricing.js), niente
  // Smart Pairing; fuori da Milano citta' "spostamento calcolato nel preventivo".
  const isHandToHandQuote = svcType === "h2h";
  const h2hOperatorHours = isHandToHandQuote ? handToHandOperatorHours(data) : null;
  const h2hNeedsTravel = isHandToHandQuote && handToHandNeedsTravel(handToHandStartComuni(data));
  // P0 WIRING REALE — griglia territoriale attiva SOLO per D2D (sezione 9
  // del ticket precedente + sezione 9 di questo: "NON applicare
  // automaticamente questa griglia a... ALTRI SERVIZI"). h2h/b2b restano
  // sulla tariffa flat QUOTE_PRICES invariata (distributionZonesForPricing
  // resta null per loro, calculateQuotePricing ricade sul vecchio calcolo).
  const distributionZonesForPricing = svcType === "d2d"
    ? isMultiZoneQuote ? buildMultiZoneDistributionZones(multiZoneSummary) : resolveConfiguratorDistributionZones(withAllocationForQuantity(singlePointOfSaleDistributionInput || data, flyerQty), flyerQty).zones
    : null;
  const zones = data.zones || [];
  const selZ = [...S2_ZONES.filter(z => zones.includes(z.id)), ...(data.selectedCaps || []).map(cap => data.capDataMap?.[cap]).filter(Boolean)].filter(z => !z.unavailable);
  const totF = selZ.reduce((a, z) => a + z.families, 0);
  const totP = selZ.reduce((a, z) => a + z.pop, 0);
  // Fallback coverage (no flyers / requirement): weighted by families, like analysis-istat.
  const avgCov = familiesWeightedCoverage(selZ);
  const avgFIdx = selZ.length > 0 ? Math.round(selZ.reduce((a, z) => a + z.familyIdx, 0) / selZ.length) : 0;
  const avgFlow = selZ.length > 0 ? Math.round(selZ.reduce((a, z) => a + z.flowScore, 0) / selZ.length) : 0;
  const avgCD = selZ.length > 0 ? Math.round(selZ.reduce((a, z) => a + z.commDens, 0) / selZ.length) : 0;
  const avgRed = selZ.length > 0 ? Math.round(selZ.reduce((a, z) => a + z.reddito, 0) / selZ.length) : 0;
  const avgStr = selZ.length > 0 ? Math.round(selZ.reduce((a, z) => a + z.stranieri, 0) / selZ.length * 10) / 10 : 0;
  const avgOcc = selZ.length > 0 ? Math.round(selZ.reduce((a, z) => a + z.occup, 0) / selZ.length * 10) / 10 : 0;
  const avgImp = selZ.reduce((a, z) => a + z.imprese, 0);
  const avgIV = selZ.length > 0 ? Math.round(selZ.reduce((a, z) => a + z.indVec, 0) / selZ.length) : 0;
  const genderValues = selZ.map(z => z.genderM).filter(n => n != null);
  const avgGM = genderValues.length ? Math.round(genderValues.reduce((a, n) => a + n, 0) / genderValues.length) : null;
  const avgGF = avgGM == null ? null : 100 - avgGM;
  const maxOpDays = {
    d2d: selZ.reduce((a, z) => Math.max(a, z.operDays), 0),
    h2h: selZ.reduce((a, z) => Math.max(a, z.operDaysH2H), 0),
    b2b: selZ.reduce((a, z) => Math.max(a, z.operDaysB2B), 0)
  };
  const selDays = data.selectedDates || data.days || [];
  // Durata campagna letta dallo stato esistente (giornate confermate in Step 3).
  // Nessuna data confermata -> "Da definire con il team": si usa la fascia base come prezzo indicativo.
  const campaignDurationKnown = selDays.length > 0;
  const dedicatedSupervisionPrice = campaignDurationKnown && selDays.length > 7 ? 70 : 45;
  const realStep3Slots = Array.isArray(data.smartPairingSlots) ? data.smartPairingSlots : [];
  const realStep3Pairs = Object.fromEntries(realStep3Slots.map(slot => {
    const key = slot.date || slot.day || slot.giorno;
    if (!key) return null;
    const type = slot.type === "same" || slot.matchType === "same" ? "same" : "nearby";
    const maxDisc = type === "same" ? 40 : 20;
    const rawDiscount = Number(slot.discountPercent ?? slot.discount_pct ?? slot.discount ?? 0);
    return [key, {
      type,
      disc: Math.max(0, Math.min(maxDisc, Number.isFinite(rawDiscount) ? rawDiscount : 0)),
      zone: slot.zone || slot.area || slot.comune || "Zona compatibile",
      source: slot.source || "backend"
    }];
  }).filter(Boolean));
  const realSelectedPairingDiscounts = selDays.map(k => realStep3Pairs[k]?.disc).filter(v => Number(v) > 0);
  const disc = !isHandToHandQuote && realSelectedPairingDiscounts.length ? Math.round(realSelectedPairingDiscounts.reduce((a, v) => a + v, 0) / realSelectedPairingDiscounts.length) : 0;
  const alreadyPrinted = data.alreadyPrinted ?? data.hasFlyers === "yes";
  const productionServices = [...new Set([...(data.printServices || []), ...(data.extraServices || [])])].filter(s => ["stampa", "grafica"].includes(s));
  // Unica fonte dati per i servizi extra: estratta in
  // src/lib/extraServicesRegistry.js cosi' sia Step4 sia il Preventivo
  // Rapido possono importarla senza duplicare prezzi/label. Le 2 voci a
  // prezzo dinamico (printing, dedicated_supervision) restano parametrizzate
  // sulle stesse closure locali di questo componente.
  const EXTRA_SERVICES_REGISTRY = buildExtraServicesRegistry({
    flyerQty,
    durationDays: selDays.length || 1,
    campaignDurationKnown,
    printConfig: data.printing ? { ...data.printing, urgency: data.urgency } : null
  });
  const svcCommercial = buildSvcCommercial(EXTRA_SERVICES_REGISTRY);
  const EXTRA_SERVICES_BY_ID = buildExtraServicesById(EXTRA_SERVICES_REGISTRY);
  const selectedExtras = normalizeSelectedExtras(data, EXTRA_SERVICES_BY_ID);
  const selectedExtraIds = selectedExtras.map(s => s.id);
  const optionalExtras = buildOptionalExtras(EXTRA_SERVICES_BY_ID);
  const addOptionalExtra = id => setData(d => ({
    ...d,
    extraServices: [...new Set([...(d.extraServices || []), id])]
  }));
  const removeOptionalExtra = ext => setData(d => {
    const removeSet = new Set([ext.id, ext.addId, ...(ext.removeIds || [])].filter(Boolean));
    return {
      ...d,
      extraServices: (d.extraServices || []).filter(id => !removeSet.has(id)),
      printServices: (d.printServices || []).filter(id => !removeSet.has(id))
    };
  });
  const isOptionalExtraSelected = ext => selectedExtraIds.includes(ext.id);
  const activeDemoExtra = optionalExtras.find(ext => ext.id === activeDemoId) || null;
  const openExtraDemo = ext => {
    if (!ext) return;
    console.log("[EXTRA_DEMO_OPENED]", {
      id: ext.id,
      label: ext.label,
      area: mainAreaLabel
    });
    console.log("[EXTRA_DEMO_DATA_SOURCE]", {
      id: ext.id,
      source: "step4_current_configuration",
      area: mainAreaLabel,
      quantity: flyerQty,
      service: tLabel
    });
    console.log("[EXTRA_DEMO_NO_MOCK]", {
      id: ext.id,
      mock: false
    });
    setActiveDemoId(ext.id);
  };
  const renderExtraDemo = ext => {
    if (!ext) return null;
    const accent = svcCommercial[ext.id]?.col || C.orange;
    const demoLabel = {
      tracking_gps: "Esempio illustrativo · Tracking GPS",
      photo_proof: "Foto geolocalizzata",
      graphic_design: "Anteprima grafica",
      dedicated_supervision: "Anteprima supervisione"
    }[ext.id] || "Anteprima";
    const realCoverage = coverageForSummary ?? kpis.coverage ?? avgCov ?? null;
    const realFamilies = isMultiZoneQuote ? kpis.families ?? null : kpis.families ?? totF ?? null;
    const realComuniCount = kpisComuniCount ?? selectedZoneNames.length ?? null;
    const realAreaScore = kpis.familyIndex ?? avgFIdx ?? 0;
    const realReachScore = kpis.reachScore ?? (selZ.length ? Math.round(selZ.reduce((a, z) => a + (z.reachD2D || 0), 0) / selZ.length) : realCoverage || 0);
    const realRoiScore = kpis.roiScore ?? (selZ.length ? Math.round(selZ.reduce((a, z) => a + (z.roiD2D || 0), 0) / selZ.length) : realCoverage || 0);
    const realConfidenceScore = kpis.confidenceScore ?? (selZ.length ? Math.round(selZ.reduce((a, z) => a + (z.confD2D || 0), 0) / selZ.length) : 82);
    const aiQualityScore = Math.round(([realAreaScore, realReachScore, realRoiScore, realConfidenceScore].filter(v => Number.isFinite(Number(v)) && Number(v) > 0).reduce((a, v) => a + Number(v), 0) || 0) / Math.max(1, [realAreaScore, realReachScore, realRoiScore, realConfidenceScore].filter(v => Number.isFinite(Number(v)) && Number(v) > 0).length));
    const aiLevel = aiQualityScore >= 86 ? "ottimo" : aiQualityScore >= 74 ? "avanzato" : aiQualityScore >= 58 ? "buono" : "base";
    const coveragePartial = realCoverage != null && realCoverage < 100;
    const realMunicipalityRows = (pdfMunicipalities?.length ? pdfMunicipalities : selectedZoneNames.map((name, index) => ({
      name,
      estimatedFlyers: selectedZoneNames.length ? Math.round(flyerQty / selectedZoneNames.length) : flyerQty,
      coveragePct: realCoverage,
      status: coveragePartial ? "Copertura parziale" : "Copertura pianificata",
      contributionPct: selectedZoneNames.length ? Math.round(100 / selectedZoneNames.length) : 100
    }))).filter(row => row?.name);
    const unavailablePanel = title => <div style={{
      padding: 18,
      borderRadius: 16,
      background: "rgba(255,255,255,.035)",
      border: "1px solid rgba(255,255,255,.08)",
      fontFamily: F.sans
    }}>
        <div style={{
        fontSize: 12,
        fontWeight: 900,
        color: C.white,
        marginBottom: 6
      }}>{title}</div>
        <div style={{
        fontSize: 12,
        color: "rgba(255,255,255,.56)",
        lineHeight: 1.55
      }}>Disponibile dopo avvio campagna.</div>
      </div>;
    const demoSelected = isOptionalExtraSelected(ext);
    const lockedPanel = (title, text = "Disponibile dopo aggiunta al preventivo") => <div style={{
      padding: 16,
      borderRadius: 15,
      background: "rgba(255,255,255,.035)",
      border: "1px solid rgba(255,255,255,.085)",
      fontFamily: F.sans
    }}>
        <div style={{
        display: "flex",
        justifyContent: "space-between",
        gap: 12,
        alignItems: "center",
        marginBottom: 8
      }}>
          <div style={{
          fontSize: 12,
          fontWeight: 900,
          color: C.white
        }}>{title}</div>
          <span style={{
          padding: "4px 8px",
          borderRadius: 999,
          background: "rgba(232,87,26,.12)",
          border: "1px solid rgba(232,87,26,.26)",
          color: C.orange,
          fontSize: 10,
          fontWeight: 900
        }}>LOCKED</span>
        </div>
        <div style={{
        fontSize: 12,
        color: "rgba(255,255,255,.58)",
        lineHeight: 1.55
      }}>{text}</div>
      </div>;
    const previewKpis = [["Zona", mainAreaLabel, C.white], [isHandToHandQuote ? "Materiale" : "Volantini", formatNumber(flyerQty), C.orange], ["Famiglie stimate", isMultiZoneQuote && realFamilies == null ? UNIQUE_HOUSEHOLDS_NOT_DETERMINABLE_LABEL : formatNumber(realFamilies), C.green], ["Copertura stimata", realCoverage != null ? `${realCoverage}%` : "-", C.green], ["Comuni", realComuniCount != null ? formatNumber(realComuniCount) : "-", C.blue], ["Totale", eur(grandTotal), C.orange]];
    if (ext.id === "tracking_gps") {
      return <div style={{
        display: "grid",
        gridTemplateColumns: isMobile ? "1fr" : "1.25fr .75fr",
        gap: 16
      }}>
          <div style={{
          minHeight: 300,
          borderRadius: 18,
          border: "1px solid rgba(255,255,255,.10)",
          background: "linear-gradient(135deg,#101f35,#07111f)",
          position: "relative",
          overflow: "hidden"
        }}>
            <div style={{
            position: "absolute",
            inset: 0,
            opacity: .28,
            backgroundImage: "linear-gradient(rgba(255,255,255,.06) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.06) 1px, transparent 1px)",
            backgroundSize: "44px 44px"
          }} />
            <svg viewBox="0 0 520 300" style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%"
          }} aria-hidden="true">
              <path d="M58 224 C130 132, 194 198, 248 128 S390 78, 456 150" fill="none" stroke={accent} strokeWidth="5" strokeLinecap="round" strokeDasharray="12 10" />
              {[["58", "224"], ["168", "178"], ["248", "128"], ["356", "102"], ["456", "150"]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i === 4 ? 11 : 7} fill={i === 4 ? C.orange : accent} />)}
            </svg>
            <div style={{
            position: "absolute",
            top: 16,
            left: 16,
            padding: "7px 11px",
            borderRadius: 999,
            background: "rgba(46,204,138,.14)",
            border: "1px solid rgba(46,204,138,.35)",
            color: C.green,
            fontFamily: F.sans,
            fontSize: 11,
            fontWeight: 900
          }}>{demoLabel}</div>
            <div style={{
            position: "absolute",
            right: 16,
            bottom: 16,
            padding: 14,
            borderRadius: 14,
            background: "rgba(7,17,31,.82)",
            border: "1px solid rgba(255,255,255,.12)",
            fontFamily: F.sans,
            fontSize: 12,
            color: "rgba(255,255,255,.72)"
          }}>Operatore 02 - zona nord<br /><b style={{
              color: C.white
            }}>68% percorso completato</b></div>
          </div>
          <div style={{
          display: "grid",
          gap: 10
        }}>
            {["Partenza operatore - 09:10", "Zona coperta - 68%", "Completamento stimato - 12:30"].map((row, i) => <div key={row} style={{
            padding: 14,
            borderRadius: 13,
            background: "rgba(255,255,255,.045)",
            border: "1px solid rgba(255,255,255,.08)",
            color: C.white,
            fontFamily: F.sans,
            fontSize: 13
          }}><span style={{
              color: accent,
              fontWeight: 900,
              marginRight: 8
            }}>{i + 1}</span>{row}</div>)}
          </div>
        </div>;
    }
    if (ext.id === "photo_proof") {
      return <div>
        <div data-testid="extra-demo-example-label" style={{
          display: "inline-block",
          marginBottom: 10,
          padding: "5px 10px",
          borderRadius: 999,
          background: "rgba(251,191,36,.12)",
          border: "1px solid rgba(251,191,36,.35)",
          color: "#FBBF24",
          fontFamily: F.sans,
          fontSize: 11,
          fontWeight: 900
        }}>Esempio illustrativo · non sono foto reali</div>
        <div style={{
        display: "grid",
        gridTemplateColumns: isMobile ? "1fr" : "repeat(3,1fr)",
        gap: 12
      }}>
          {[["Via Roma", "10:18"], ["Centro", "10:42"], ["Zona nord", "11:05"], ["Stazione", "11:34"], ["Quartiere est", "12:02"], ["Piazza", "12:21"]].map(([zone, time], i) => <div key={`${zone}-${time}`} style={{
          aspectRatio: "4/3",
          borderRadius: 14,
          padding: 12,
          background: `linear-gradient(135deg, rgba(96,165,250,.22), rgba(232,87,26,.10)), linear-gradient(${135 + i * 22}deg,#102036,#07111f)`,
          border: "1px solid rgba(255,255,255,.10)",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between"
        }}>
              <span style={{
            alignSelf: "flex-start",
            padding: "4px 8px",
            borderRadius: 999,
            background: "rgba(46,204,138,.14)",
            color: C.green,
            fontFamily: F.sans,
            fontSize: 10,
            fontWeight: 900
          }}>foto geolocalizzata</span>
              <div style={{
            fontFamily: F.sans,
            fontSize: 12,
            color: C.white
          }}><b>{zone}</b><br /><span style={{
              color: "rgba(255,255,255,.58)"
            }}>Esempio - {time}</span></div>
            </div>)}
        </div>
        </div>;
    }
    return <div style={{
      display: "grid",
      gridTemplateColumns: isMobile ? "1fr" : ".75fr 1.25fr",
      gap: 14
    }}>
        <div style={{
        padding: 20,
        borderRadius: 18,
        background: "rgba(46,204,138,.08)",
        border: "1px solid rgba(46,204,138,.24)",
        display: "grid",
        placeItems: "center",
        minHeight: 240
      }}>
          <div style={{
          width: 154,
          height: 154,
          borderRadius: "50%",
          border: "14px solid rgba(46,204,138,.18)",
          display: "grid",
          placeItems: "center",
          boxShadow: "inset 0 0 0 1px rgba(255,255,255,.12)"
        }}>
            <div style={{
            textAlign: "center"
          }}><div style={{
              fontFamily: F.serif,
              fontSize: 30,
              color: C.green,
              lineHeight: 1
            }}>Anteprima</div><div style={{
              fontFamily: F.sans,
              fontSize: 10,
              color: "rgba(255,255,255,.52)",
              textTransform: "uppercase",
              letterSpacing: ".08em"
            }}>Demo</div></div>
          </div>
        </div>
        <div style={{
        display: "grid",
        gap: 10
      }}>
          {["Anteprima disponibile dalla configurazione corrente.", "Il servizio si attiva solo con Aggiungi al preventivo."].map(row => <div key={row} style={{
          padding: 13,
          borderRadius: 13,
          background: "rgba(255,255,255,.045)",
          border: "1px solid rgba(255,255,255,.08)",
          fontFamily: F.sans,
          fontSize: 13,
          color: "rgba(255,255,255,.74)"
        }}><b style={{
            color: C.green
          }}>Demo</b> {row}</div>)}
        </div>
      </div>;
  };
  // P1 PRICING ENGINE sezione 11: sostituiti -5/-10/-15 con -3/-5/-8.
  const subDiscPct = data.planDiscount || {
    single: 0,
    monthly3: 3,
    monthly6: 5,
    monthly12: 8
  }[data.subscription] || 0;
  // P1 STAMPA SEPARATA DAL PREVENTIVO: "printing" e' un prezzo indicativo da
  // confermare in tipografia, non fa parte del totale distribuzione pagabile
  // (total_amount). Va escluso dall'array "extras" passato al motore prezzi
  // e mostrato/salvato come stima separata (metadata.printing.estimatedPrice).
  const printingExtra = selectedExtras.find(e => e.id === "printing") || null;
  const distributionExtras = selectedExtras.filter(e => e.id !== "printing");
  // Prezzo stampa reale (matrice A5 Pixartprinting) — coerente con la
  // grammatura/carta/lati/colore selezionati. priceStatus decide se mostrare
  // un importo o "Da verificare". Mai sommato al totale distribuzione.
  const printQuote = calculatePrintPrice({
    quantity: flyerQty,
    printFormat: data.printing?.format,
    grammage: data.printing?.grammage,
    sides: data.printing?.sides,
    color: data.printing?.color,
    paperType: data.printing?.paperType,
    fold: data.printing?.folding,
    orientation: data.printing?.orientation,
    urgency: data.urgency,
    enabled: Boolean(data.printing?.enabled),
  });
  const printPriceKnown = printQuote.customerPrice != null;
  const printingEstimatedPrice = printPriceKnown ? printQuote.customerPrice : 0;
  const pricing = isMultiZoneQuote && !multiPvPlan?.ready
    ? { baseCost: null, smartPairingDiscount: null, urgencySurcharge: null, subtotalBeforePlan: null, planDiscountAmount: null, extraCost: null, total: null }
    : isHandToHandQuote
    ? calculateHandToHandPricing({ operatorHours: h2hOperatorHours, urgency: data.urgency, planDiscountPct: subDiscPct, extras: distributionExtras })
    : calculateQuotePricing({ quantity: flyerQty, pricePerThousand, smartPairingDiscountPct: disc, urgency: data.urgency, planDiscountPct: subDiscPct, extras: distributionExtras,
        // Il multi-PV usa il prezzo gia' calcolato per PV (minimo una sola
        // volta); il motore multi-comune tradizionale rimane invariato.
        baseCostOverride: isMultiZoneQuote && multiPvPlan?.ready ? multiPvPlan.distributionTotal : null,
        distributionZones: isMultiZoneQuote ? null : distributionZonesForPricing });
  const h2hQuoteDetail = isHandToHandQuote ? {
    calculation: describeHandToHandCalculation(pricing.operatorHours),
    operators: pricing.operators,
    totalHours: pricing.totalHours,
    rate: H2H_HOURLY_RATE_EUR,
    flyersRange: pricing.flyersRange,
    travelNote: h2hNeedsTravel ? H2H_TRAVEL_NOTE : null
  } : null;
  const { baseCost, smartPairingDiscount, urgencySurcharge: urgSurch, subtotalBeforePlan, planDiscountAmount, extraCost, total } = pricing;

  // STAMPA e GRAFICA — voci SEPARATE, mai dentro il motore distribuzione
  // (calculateQuotePricing) e mai una dentro l'altra.
  //   stampa:  data.printing.selected (alias legacy: enabled) -> printQuote.customerPrice
  //   grafica: data.printing.artwork.required && .selected -> GRAPHIC_SERVICE_PRICE
  const printingSelected = Boolean(data.printing?.selected ?? data.printing?.enabled);
  const printingLinePrice = printingSelected && printPriceKnown ? printQuote.customerPrice : 0;
  const artworkRequired = Boolean(data.printing?.artwork?.required ?? (data.printing?.artworkStatus === "da_creare"));
  const artworkSelected = Boolean(data.printing?.artwork?.selected);
  const graphicLinePrice = computeGraphicEstimate({ artworkRequired, artworkSelected });
  // Riepilogo prezzi (ticket §3): Distribuzione + Stampa + Grafica + Extra.
  // `total` = distribuzione + extra distribuzione (motore invariato).
  const grandTotal = total == null ? null : Number((total + printingLinePrice + graphicLinePrice).toFixed(2));
  const multiPvVatSummary = isMultiZoneQuote ? buildQuoteVatSummary(grandTotal) : null;
  const assistantContext = buildQuoteAssistantStep4Context(data, {
    distributionBase: baseCost,
    smartPairingDiscount,
    urgencySurcharge: urgSurch,
    planDiscount: planDiscountAmount,
    distributionAndExtrasTotal: total,
    printingSelected,
    printingAmount: printingLinePrice,
    graphicsRequired: artworkRequired,
    graphicsSelected: artworkSelected,
    graphicsAmount: graphicLinePrice,
    extras: distributionExtras.map((item) => ({ id: item.id, label: item.label, description: item.description, amount: item.price })),
    grandTotal,
    pdfAvailable: true
  });
  const assistantContextKey = JSON.stringify(assistantContext);
  useEffect(() => {
    onAssistantContextChange?.(assistantContext);
  }, [onAssistantContextChange, assistantContextKey]);
  // P0 WIRING REALE sezione 7/8: percentuale reale applicata (0/20/35),
  // usata per correggere le etichette "+30%" statiche sotto (non
  // riflettevano piu' la vera sovrapprezzo dopo il fix dell'urgenza a 3
  // livelli, e non distinguevano affatto "express").
  const urgencySurchargePctLabel = URGENCY_SURCHARGE_PCT[data.urgency === "urgent" ? "urgent" : data.urgency === "express" ? "express" : "standard"] ?? 0;
  const flyWRaw = {
    80: 80,
    115: 115,
    135: 135,
    170: 170,
    300: 300
  }[data.printGramm || data.flyerWeight] || null;
  const flyW = flyWRaw ? `${flyWRaw} g/m²` : data.printGramm || data.flyerWeight ? formatPaperWeight(data.printGramm || data.flyerWeight) : "-";
  const subL = {
    single: "Singola",
    monthly3: "3 mesi",
    monthly6: "6 mesi",
    monthly12: "12 mesi"
  }[data.campaignPlan || data.subscription] || "-";
  const isH2H = svcType === "h2h";
  const isB2B = svcType === "b2b" || svcType === "business-distribution";
  const step4BusinessMaterialPlan = isB2B ? data.businessMaterialPlan || calculateBusinessMaterials(data.selectedOperationalPois || [], data.poiAssignments || {}, data) : null;
  const step4BusinessOperationalPlan = isB2B ? data.businessOperationalPlan || calculateBusinessOperationalPlan((data.selectedOperationalPois || []).length, data) : null;
  const hasOperationalWaypoints = (data.operationalWaypoints?.length || data.gpsPlannedPoints?.length || data.metadata?.operational_waypoints?.length || 0) > 0;
  const hasZones = data.selectedCaps && data.selectedCaps.length > 0 || data.selectedComuni && data.selectedComuni.length > 0 || zones.length > 0 || (isH2H || isB2B) && hasOperationalWaypoints || isB2B && (data.selectedOperationalPois?.length || 0) > 0;
  const coverageBlocked = false;
  // Multi-zona: mai inviare una campagna con zone incomplete o con un
  // servizio per cui l'aggregazione multi-zona non esiste ancora.
  const multiZoneBlocked = multiZoneUnsupported || isMultiZoneQuote && (!multiZoneSummary.allZonesReady || !multiPvPlan?.ready);
  // Business e' una richiesta "Su progetto": la mappa e' facoltativa.
  // Lo Step 1 raccoglie gia' il comune/la zona testuale e le altre risposte;
  // non richiedere selectedComuni o POI soltanto per abilitare l'invio.
  const businessMissing = isB2B ? businessMissingAnswers(data) : [];
  const canConfirm = isB2B ? businessMissing.length === 0 : Boolean(svcType && flyerQty != null && flyerQty > 0 && data.flyerFormat && hasZones && Number.isFinite(total) && !coverageBlocked && !multiZoneBlocked);
  const confirmProblem = isB2B ? businessMissing[0]?.label || "" : multiZoneUnsupported ? "Più zone disponibili solo per Door to Door" : isMultiZoneQuote && !multiZoneSummary.allZonesReady ? `Completa ${multiZoneSummary.incompleteZones.map(z => z.label).join(", ")} nello Step 2` : isMultiZoneQuote && !multiPvPlan?.ready ? `Dati territoriali insufficienti: ${(multiPvPlan?.issues || []).slice(0, 2).join(' · ')}` : !hasZones ? "Completa la zona" : coverageBlocked ? "quantità volantini insufficiente" : !Number.isFinite(total) ? "Totale non calcolabile" : "";
  const pairingMonth = data.selectedMonth?.month ?? (data.startDate ? new Date(`${data.startDate}T00:00:00`).getMonth() : new Date().getMonth());
  const pairingYear = data.selectedMonth?.year ?? (data.startDate ? new Date(`${data.startDate}T00:00:00`).getFullYear() : new Date().getFullYear());
  const pairsData = realStep3Pairs;
  const box = (e = {}) => ({
    background: "rgba(255,255,255,.04)",
    borderRadius: 13,
    border: "1px solid rgba(255,255,255,.08)",
    ...e
  });
  const eur = n => formatQuoteCurrency(n, 2);
  const eur4 = n => formatQuoteCurrency(n, 4);
  const pctToFraction = (pct, unitWord = "famiglia", pluralWord = "famiglie") => formatCoverageProportion(pct, unitWord, pluralWord);
  const cleanSource = s => truthfulSourceLabel(s || "");
  const familiesSourceLabel = (isMultiZoneQuote ? data.serviceKpis?.familiesEstimated : (data.serviceKpis?.familiesEstimated ?? data.campaignZones?.[0]?.serviceKpis?.familiesEstimated)) ? FAMILIES_ESTIMATE_SOURCE_LABEL : ISTAT_HOUSEHOLDS_SHORT;
  const nonEmpty = arr => arr.filter(x => x && x.v !== undefined && x.v !== null && x.v !== "" && x.v !== "-");
  const kpis = isMultiZoneQuote ? {
    ...(data.serviceKpis || {}),
    // Somme di zona: esatte solo per zone disgiunte (capacityStatus).
    families: multiZoneSummary.totalFamilies,
    pop: null,
    population: null,
    recommendedFlyers: multiZoneSummary.totalRequiredFlyers,
    coverage: multiZoneSummary.totalRequiredFlyers > 0 ? Math.min(100, Math.round(multiZoneSummary.totalQuantity / multiZoneSummary.totalRequiredFlyers * 100)) : null,
    comuniCount: getCampaignMunicipalityNames(data.campaignZones).length || null
  } : singlePointOfSale ? {
    // KPI del PV superstite dal suo snapshot (scritto da Step2 con gli stessi
    // serviceKpis): data.serviceKpis puo' essere quello del PV eliminato.
    ...(data.serviceKpis || {}),
    families: singlePointOfSale.families ?? data.serviceKpis?.families,
    pop: singlePointOfSale.population ?? data.serviceKpis?.pop,
    population: singlePointOfSale.population ?? data.serviceKpis?.population,
    recommendedFlyers: singlePointOfSale.requiredFlyers ?? data.serviceKpis?.recommendedFlyers,
    coverage: singlePointOfSale.source.kpiSnapshot?.coverage ?? data.serviceKpis?.coverage
  } : data.serviceKpis || {};
  const step4Omi = data.metadata?.omi ?? null;
  const step4AnalysisLevel = data.analysisLevel || data.metadata?.analysis_level || kpis.analysisLevel || "comune";
  const step4TerritoryPluralLabel = step4AnalysisLevel === "nil" ? "Zone NIL" : "Comuni";
  const zoneAllocs = isMultiZoneQuote ? flattenMultiZoneAllocation(multiZoneSummary) : singlePointOfSale ? singlePointOfSale.allocation : data.zonesAllocation || [];
  const territoryCounts = !isMultiZoneQuote && zoneAllocs.length > 0 ? countTerritories(zoneAllocs) : null;
  const plannedGpsPoints = data.operationalWaypoints || data.gpsPlannedPoints || data.metadata?.operational_waypoints || [];
  const allocatedRequirement = zoneAllocs.length ? zoneAllocs.reduce((a, z) => a + Number(z.requiredFlyers ?? 0), 0) : null;
  const requiredQty = isMultiZoneQuote ? multiZoneSummary.totalRequiredFlyers : singlePointOfSale ? singlePointOfSale.requiredFlyers ?? allocatedRequirement : data.searchMode === "municipality" ? kpis.recommendedFlyers ?? data.fullCoverageFlyers ?? data.requiredTotalFlyers ?? allocatedRequirement : data.fullCoverageFlyers ?? data.requiredTotalFlyers ?? kpis.recommendedFlyers ?? allocatedRequirement;
  const rawRemainingQty = flyerQty == null || requiredQty == null ? null : flyerQty - requiredQty;
  const remainingQty = isMultiZoneQuote || singlePointOfSale ? rawRemainingQty == null ? null : Math.max(0, rawRemainingQty) : data.remainingFlyers ?? data.remainingQuantity ?? Math.max(0, rawRemainingQty);
  const missingQty = rawRemainingQty == null ? null : Math.max(0, -rawRemainingQty);
  const quantityIsSufficient = rawRemainingQty == null ? null : rawRemainingQty >= 0;
  const step4AreaLabel = value => {
    if (value == null || value === false) return "";
    if (typeof value === "string" || typeof value === "number") return String(value);
    if (Array.isArray(value)) return value.map(step4AreaLabel).filter(Boolean).join(", ");
    return value.label || value.name || value.comune_name || value.cityName || value.display_name || "";
  };
  const selectedZoneNames = isMultiZoneQuote ? multiZoneSummary.zones.map(z => z.label) : data.areaMode === "cap" ? (data.selectedCaps || []).map(cap => `CAP ${cap}`) : (() => {
    const fromData = data.selectedComuni?.length ? data.selectedComuni : data.selectedMunicipalities?.length ? data.selectedMunicipalities : null;
    if (fromData) return fromData.map(step4AreaLabel).filter(Boolean);
    const fromAllocs = zoneAllocs.map(z => step4AreaLabel(z.name)).filter(Boolean);
    return fromAllocs.length ? fromAllocs : selZ.map(z => step4AreaLabel(z.name)).filter(Boolean);
  })();
  const isMunicipalityMode = data.searchMode === "municipality";
  // Same "Comune" vs "Raggio" concept Step2 derives locally as isComuneMode
  // (activeAreaTab === "comune"); Step4 has no activeAreaTab of its own, so
  // it reuses the equivalent data.searchMode-based check computed above.
  const isComuneMode = isMunicipalityMode;
  const radiusZoneRows = !isQuick && data.radius && !isMunicipalityMode ? zoneAllocs.length > 0
  // Real allocation rows from Step 2 (API zones) — never fall back to the
  // hardcoded S2_ZONES demo list when the current payload is available.
  ? zoneAllocs.map(a => ({
    id: a.id,
    name: a.name
  })) : S2_ZONES.filter(z => {
    if (selectedZoneNames.includes(z.name)) return true;
    if (!data.city?.id && !data.cityName) return false;
    const cityId = data.city?.id || S2_CITIES.find(c => c.name === data.cityName)?.id;
    const dist = cityId ? z.dist?.[cityId] : null;
    return dist != null && dist <= data.radius + Math.sqrt(z.area / Math.PI);
  }) : selZ;
  const breakdownRows = radiusZoneRows.map(z => {
    const isCapZone = (z.id || "").startsWith("cap_");
    const alloc = zoneAllocs.find(a => a.id === z.id);
    const selectedRow = isCapZone || Boolean(alloc) || zones.includes(z.id);
    const estimatedFlyers = alloc?.assignedFlyers ?? (selectedRow ? svcType === "d2d" ? getZoneFullCoverageFlyers(z) : z.families : null);
    const coveragePercent = alloc?.coveragePercent ?? (selectedRow ? z.coverage : null);
    const contribution = requiredQty > 0 && selectedRow ? Math.round((alloc?.requiredFlyers || estimatedFlyers || 0) / requiredQty * 100) : null;
    return {
      ...z,
      alloc,
      selectedRow,
      estimatedFlyers,
      coveragePercent,
      contribution
    };
  });
  // BUG (riprodotto dal vivo: Milano -> NIL BRUZZANO isolata -> Step4 mostrava
  // "Milano (MI)" invece di "BRUZZANO" in ZONA/COMUNE, titolo, PDF e
  // metadata.zona del payload campagna — confermato anche nel payload REALE
  // inviato a submit-campaign-request). Root cause reale: selectedZoneNames
  // preferisce data.selectedComuni (sempre ["Milano"], il comune padre,
  // popolato anche in modalita' NIL) PRIMA di considerare zoneAllocs, quindi
  // selectedZoneNames[0] non e' mai la NIL specifica in questo scenario.
  // zoneAllocs (Step2) e' invece SEMPRE corretto per singola zona (verificato
  // dal vivo: name="BRUZZANO"), ed e' gia' la fonte usata da
  // campaignZonesPayload per i campaign_zones reali. Con UNA sola zona in
  // zoneAllocs, quel nome specifico va preferito; con piu' zone (incl.
  // "Milano completo") il comportamento resta invariato.
  const mainAreaLabel = isMultiZoneQuote ? getCampaignMunicipalityNames(data.campaignZones).join(" + ") || "Aree selezionate" : (zoneAllocs.length === 1 && step4AreaLabel(zoneAllocs[0].name)) || (selectedZoneNames.length === 1 && selectedZoneNames[0]) || step4AreaLabel(data.cityName) || step4AreaLabel(data.comune) || selectedZoneNames[0] || "l'area selezionata";
  const estimatedFamiliesForSummary = svcType === "d2d" ? isMultiZoneQuote ? multiZoneSummary.totalFamilies : kpis.families ?? (selZ.length ? totF : null) : null;
  const familiesDisplay = uniqueFamiliesUndetermined ? UNIQUE_HOUSEHOLDS_NOT_DETERMINABLE_LABEL : formatNumber(estimatedFamiliesForSummary, "—");
  const coverageForSummary = svcType === "d2d" ? requiredQty > 0 ? Math.min(100, Math.round(flyerQty / requiredQty * 100)) : isMultiZoneQuote ? null : kpis.coverage ?? (selZ.length ? avgCov : null) : null;
  const fallbackCoverageText = (kpis.coverage ?? avgCov) == null ? "—" : `${kpis.coverage ?? avgCov}%`;
  // Surplus decision made in Step 2 (municipality mode, quantity > recommended).
  // Display-only override on the sufficient-coverage message — never fed back
  // into families/coverage calculations.
  const coverageStrategy = data.coverageStrategy || null;
  const hasSurplusQty = quantityIsSufficient && remainingQty > 0;
  // Log once per actual value change, not on every render — logging inline in
  // the component body was firing on every re-render (any keystroke/state
  // change in Step 4), making a single legitimate value look like log spam.
  useEffect(() => {
    if (import.meta.env.DEV && coverageStrategy) console.log("[STEP4_COVERAGE_STRATEGY_RECEIVED]", coverageStrategy);
  }, [coverageStrategy]);
  const operationalSummary = svcType === "d2d" && uniqueFamiliesUndetermined && quantityIsSufficient ? `La quantità inserita copre il fabbisogno dei punti vendita (${coverageForSummary}% di copertura). ${UNIQUE_HOUSEHOLDS_NOT_DETERMINABLE_LABEL}: i territori dei punti vendita si sovrappongono e i dati disponibili non consentono di contarle una sola volta.` : svcType === "d2d" ? quantityIsSufficient == null ? `Copertura e fabbisogno per ${mainAreaLabel} non disponibili: completa l'analisi territoriale nello Step 2.` : quantityIsSufficient ? coverageStrategy === "extra_frequency" && hasSurplusQty ? `Copertura completa. I volantini extra saranno utilizzati per rinforzo distribuzione / secondo passaggio nelle aree prioritarie.` : `La campagna copre ${mainAreaLabel} con una stima di ${estimatedFamiliesForSummary.toLocaleString("it-IT", {
    useGrouping: true
  })} famiglie e ${coverageForSummary}% di copertura. La quantità inserita è sufficiente; restano ${remainingQty.toLocaleString("it-IT", {
    useGrouping: true
  })} volantini disponibili per estensione zona o scorta operativa.` : `La quantità inserita non copre completamente l'area selezionata. Mancano ${missingQty.toLocaleString("it-IT", {
    useGrouping: true
  })} volantini per raggiungere la copertura stimata.` : svcType === "h2h" ? `La campagna Hand to Hand assegna ${formatNumber(kpis.promoterCount || data.promoterCount || 1)} promoter a ${formatNumber(kpis.selectedPointCount || data.selectedOperationalPois?.length || data.operationalPoints?.length || 1)} punti operativi, con ${`circa ${formatFlyersRange(h2hQuoteDetail.flyersRange)}`} volantini stimati per turno, secondo luogo e orario.` : isB2B ? `La campagna Business comprende ${formatNumber(step4BusinessMaterialPlan?.selectedActivities || data.selectedOperationalPois?.length || 0)} attività selezionate nell'area di ${mainAreaLabel}, ${step4BusinessMaterialPlan?.materialsRequired == null ? "materiali da definire" : `${formatNumber(step4BusinessMaterialPlan.materialsRequired)} materiali necessari`} e ${step4BusinessOperationalPlan?.calculable ? `${formatNumber(step4BusinessOperationalPlan.operatorDays)} giornate-addetto stimate` : "capacità operativa da definire"}.` : `La campagna copre ${mainAreaLabel} con i dati operativi disponibili per il servizio selezionato.`;
  const selectedDatesLabel = selDays.length ? selDays.map(k => {
    const pts = k.split("-");
    return `${pts[2]} ${MONTHS_SHORT[parseInt(pts[1])]}`;
  }).join(" – ") : "Nessuna data selezionata";
  // Step 1 saves a preferred start date. It is not a confirmed Step 3 slot,
  // but suppressing it made the Step 4 period appear to have been lost.
  const preferredPeriodLabel = /^\d{4}-\d{2}-\d{2}$/.test(data.startDate || "")
    ? `${data.startDate.slice(8, 10)}/${data.startDate.slice(5, 7)}/${data.startDate.slice(0, 4)} (preferita, da confermare)`
    : "Da definire con il team";
  const serviceExtras = distributionExtras.map(e => ({
    l: e.label,
    v: e.price > 0 ? `+${eur(e.price)}` : e.isUrgent ? "Incluso in urgenza" : "Incluso",
    c: e.isUrgent ? C.red : e.price > 0 ? C.blue : C.green,
    d: e.description,
    icon: e.icon,
    status: e.status
  }));
  // Regola Fadi 2026-11-22: nessun numero inventato presentato come dato.
  // "Qualita' area", "Potenziale copertura", "Efficienza campagna" e
  // "Affidabilita' stima" erano punteggi /100 da formule con costanti nostre
  // (o default 70/75/85): non si mostrano piu', ne' qui ne' nel PDF.
  const d2dScores = [];
  const kpisPopulation = isMultiZoneQuote ? null : kpis.population ?? kpis.pop ?? (totP || null);
  // PDF (2026-11-23): popolazione solo se e' un dato reale > 0. Con piu' PV la
  // popolazione unica non e' calcolabile (kpis.population = null) e
  // formatNumber(null) restituiva "0": la riga "Popolazione stimata 0" va tolta.
  // Persone (2026-11-23): un PV = popolazione ISTAT dell'area; piu' PV =
  // rapporto popolazione/famiglie ISTAT di ogni PV x sue famiglie uniche.
  // Nessun coefficiente fisso: se non calcolabile -> null (card e riga tolte).
  const personsEstimate = estimateCampaignPersons({
    singlePopulation: isMultiZoneQuote ? null : kpisPopulation,
    plan: isMultiZoneQuote ? multiPvPlan : null,
    zones: isMultiZoneQuote ? multiZoneSummary.zones : []
  });
  const populationForPdf = personsEstimate ? personsEstimate.value : null;
  const personsSourceLabel = personsEstimate?.method === "istat_ratio_per_pv" ? "Stima da ISTAT: persone per famiglia di ogni PV × famiglie uniche" : familiesSourceLabel;
  const summaryMunicipalityNames = isMultiZoneQuote ? getCampaignMunicipalityNames(data.campaignZones) : selectedZoneNames;
  // Nel raggio il numero di comuni coinvolti non e' quello dei comuni scelti
  // come centro (spesso 1: Milano). Step 2 salva la conta delle intersezioni
  // reali in comuniNelRaggio; deve vincere sul KPI generico delle selezioni.
  // In una campagna multi-PV questo valore top-level appartiene SOLO al PV
  // attivo: non deve prevalere sull'unione dei comuni di tutti i PV.
  const radiusCommunesCount = !isMultiZoneQuote && data.areaMode === "radius" && Number(data.comuniNelRaggio) > 0 ? Number(data.comuniNelRaggio) : null;
  const summaryMunicipalityCount = radiusCommunesCount ?? (summaryMunicipalityNames.length || null);
  const kpisComuniCount = radiusCommunesCount ?? kpis.comuniCount ?? data.comuniNelRaggio ?? data.selectedComuni?.length ?? data.zones?.length ?? breakdownRows.length ?? selZ.length ?? null;
  // No validated aggregate surface in the canonical Multi-PV plan yet.
  // The legacy area and selZ belong to the active PV, never to the union.
  const d2dAreaKm2 = isMultiZoneQuote ? null : kpis.area || (selZ.length ? Math.round(selZ.reduce((a, z) => a + z.area, 0) * 10) / 10 : null);
  const d2dAvgDensity = d2dAreaKm2 && kpisPopulation ? Math.round(kpisPopulation / d2dAreaKm2) : null;
  const d2dSummarySources = data.sources?.length ? data.sources : [];
  const serviceSummaryConfig = {
    d2d: {
      title: "Output Door to Door",
      fields: [{
        l: "Famiglie operative stimate",
        v: uniqueFamiliesUndetermined ? UNIQUE_HOUSEHOLDS_NOT_DETERMINABLE_LABEL : Number(estimatedFamiliesForSummary) > 0 ? formatNumber(estimatedFamiliesForSummary) : null,
        src: familiesSourceLabel,
        c: "#22C55E"
      }, {
        l: "Popolazione stimata",
        v: populationForPdf != null ? formatNumber(populationForPdf) : null,
        src: familiesSourceLabel,
        c: "#22C55E"
      }, {
        l: "Copertura dell'area",
        v: coverageForSummary == null ? "—" : `${coverageForSummary}%`,
        src: "Dati geografici",
        c: C.green
      }, {
        l: "Quantità consigliata",
        // Senza fabbisogno calcolato non si mostra la quantita' del cliente come "consigliata".
        v: Number(requiredQty) > 0 ? formatNumber(requiredQty) : null,
        src: "Analisi interna",
        c: C.green
      }, {
        l: "Quantità inserita",
        v: formatNumber(flyerQty),
        src: "Step 1",
        c: C.white
      }, remainingQty > 0 ? {
        l: "Scorta operativa",
        v: formatNumber(remainingQty),
        src: "Calcolo",
        c: C.green
      } : missingQty > 0 ? {
        l: "Volantini mancanti",
        v: formatNumber(missingQty),
        src: "Calcolo",
        c: C.red
      } : null],
      scores: d2dScores,
      admin: [{
        l: "Densità media",
        v: d2dAvgDensity ? `${formatNumber(d2dAvgDensity)} ab./km²` : null
      }, {
        l: "Comuni nel raggio",
        v: kpisComuniCount ? formatNumber(kpisComuniCount) : null
      }, {
        l: "Età 0-14",
        v: (() => {
          const vs = selZ.map(z => z.eta14).filter(n => n != null);
          return vs.length ? `${Math.round(vs.reduce((a, n) => a + n, 0) / vs.length * 10) / 10}%` : null;
        })()
      }, {
        l: "Età 15-34",
        v: (() => {
          const vs = selZ.map(z => z.eta34).filter(n => n != null);
          return vs.length ? `${Math.round(vs.reduce((a, n) => a + n, 0) / vs.length * 10) / 10}%` : null;
        })()
      }, {
        l: "Età 35-64",
        v: (() => {
          const vs = selZ.map(z => z.eta64).filter(n => n != null);
          return vs.length ? `${Math.round(vs.reduce((a, n) => a + n, 0) / vs.length * 10) / 10}%` : null;
        })()
      }, {
        l: "Età 65+",
        v: (() => {
          const vs = selZ.map(z => z.eta65).filter(n => n != null);
          return vs.length ? `${Math.round(vs.reduce((a, n) => a + n, 0) / vs.length * 10) / 10}%` : null;
        })()
      }, {
        l: "Reddito medio stimato",
        v: avgRed ? eur(avgRed).replace(",00", "") : null
      }, {
        l: "Tasso occupazione",
        v: avgOcc ? `${avgOcc}%` : null
      }, {
        l: "% stranieri",
        v: avgStr ? `${avgStr}%` : null
      }, {
        l: "Indice vecchiaia",
        v: avgIV ? `${avgIV} anziani ogni 100 giovani` : null
      }, {
        l: "Imprese totali",
        v: avgImp ? formatNumber(avgImp) : null
      }],
      sources: d2dSummarySources
    },
    h2h: {
      title: "Output Hand to Hand",
      fields: [{
        l: "Promoter assegnati",
        v: formatNumber(kpis.promoterCount || data.promoterCount || 1),
        src: "Configurazione Step 1",
        c: C.blue
      }, {
        l: "Punti operativi",
        v: formatNumber(kpis.selectedPointCount || data.selectedOperationalPois?.length || data.operationalPoints?.length || 1),
        src: "Selezione Step 2",
        c: C.blue
      }, {
        l: "Volantini stimati per turno",
        v: h2hQuoteDetail ? `circa ${formatFlyersRange(h2hQuoteDetail.flyersRange)}` : formatNumber(kpis.estimatedCapacity || data.h2hEstimatedCapacity || requiredQty),
        src: "Operatori × ore × 250–350/ora",
        c: C.green
      }, {
        l: "POI rilevanti",
        v: formatNumber(kpis.poi),
        src: "OpenStreetMap",
        c: C.blue
      }, {
        l: "Fermate / stazioni",
        v: formatNumber(kpis.transitStops),
        src: "Trasporto pubblico / GTFS",
        c: C.purple
      }, {
        l: "Scuole / eventi",
        v: formatNumber(kpis.schoolsEvents),
        src: "Analisi interna",
        c: C.green
      }, {
        l: "Flusso potenziale",
        v: kpis.flowScore != null ? `${kpis.flowScore}/100` : null,
        src: "Analisi interna",
        c: C.blue
      }, {
        l: "Densità passaggio",
        v: kpis.passageDensity != null ? `${kpis.passageDensity}/100` : null,
        src: "Analisi interna",
        c: C.blue
      }, {
        l: "Fasce consigliate",
        v: kpis.suggestedWindows,
        src: "Analisi interna",
        c: C.white
      }],
      scores: [],
      admin: [{
        l: "Hotspot principale",
        v: kpis.strongestHotspot
      }, {
        l: "Attività vicine",
        v: kpis.nearbyBiz ? formatNumber(kpis.nearbyBiz) : null
      }],
      sources: data.sources?.length ? data.sources : []
    },
    b2b: {
      title: "Output Business Distribution",
      fields: [{
        l: "Attività selezionate",
        v: formatNumber(step4BusinessMaterialPlan?.selectedActivities || 0),
        src: "Selezione cliente — Step 2",
        c: C.green
      }, {
        l: "Materiali disponibili",
        v: formatNumber(step4BusinessMaterialPlan?.inserted || 0),
        src: "Configurazione Business — Step 1",
        c: C.white
      }, {
        l: "Materiali necessari",
        v: step4BusinessMaterialPlan?.materialsRequired == null ? "Da definire" : formatNumber(step4BusinessMaterialPlan.materialsRequired),
        src: "Copie per attività",
        c: C.blue
      }, {
        l: "Materiali residui",
        v: step4BusinessMaterialPlan?.materialsRemaining == null ? "Da definire" : formatNumber(step4BusinessMaterialPlan.materialsRemaining),
        src: "Calcolo materiali",
        c: C.green
      }, {
        l: "Materiali mancanti",
        v: step4BusinessMaterialPlan?.materialsMissing == null ? "Da definire" : formatNumber(step4BusinessMaterialPlan.materialsMissing),
        src: "Calcolo materiali",
        c: Number(step4BusinessMaterialPlan?.materialsMissing) > 0 ? C.red : C.green
      }, {
        l: "Giornate-addetto",
        v: step4BusinessOperationalPlan?.calculable ? formatNumber(step4BusinessOperationalPlan.operatorDays) : "Da calcolare",
        src: "Tempo medio per visita",
        c: C.yellow
      }, {
        l: "Addetti consigliati",
        v: step4BusinessOperationalPlan?.recommendedOperators == null ? "Da definire" : formatNumber(step4BusinessOperationalPlan.recommendedOperators),
        src: "Periodo e carico operativo",
        c: C.purple
      }, {
        l: "Modalità di consegna",
        v: businessOptionLabel(BUSINESS_DELIVERY_METHODS, data.businessDeliveryMethod),
        src: "Configurazione Business",
        c: C.white
      }, {
        l: "Referente preferito",
        v: businessOptionLabel(BUSINESS_RECIPIENTS, data.businessPreferredRecipient),
        src: "Configurazione Business",
        c: C.white
      }],
      scores: [],
      admin: [{
        l: "Obiettivo",
        v: businessOptionLabel(BUSINESS_OBJECTIVES, data.businessCampaignObjective)
      }, {
        l: "Prove richieste",
        v: (data.businessProofs || []).map(value => businessOptionLabel(BUSINESS_PROOF_OPTIONS, value)).join(", ") || "Nessuna prova aggiuntiva selezionata"
      }, {
        l: "Posizione materiale",
        v: businessOptionLabel(BUSINESS_MATERIAL_LOCATIONS, data.businessMaterialLocation)
      }, {
        l: "Periodo preferito",
        v: [data.businessPreferredStartDate, data.businessCompleteBy].filter(Boolean).join(" → ") || "Da concordare"
      }],
      sources: data.sources?.length ? data.sources : []
    }
  }[svcType] || {};
  // PDF (2026-11-23): "Zone NIL nel raggio" stampava il numero di COMUNI
  // (1 con un PV su Milano, 6 con Milano+Segrate). Le NIL si contano dalla
  // tabella territori; altrimenti la riga parla di comuni.
  const territoryCountForPdf = step4AnalysisLevel === "nil" && Number(territoryCounts?.nilCount) > 0 ? {
    l: "Zone NIL nel raggio",
    v: formatNumber(territoryCounts.nilCount),
    src: "Dati geografici / PostGIS"
  } : {
    l: "Comuni nel raggio",
    v: Number(kpisComuniCount) > 0 ? formatNumber(kpisComuniCount) : null,
    src: "Dati geografici / PostGIS"
  };
  if (svcType === "d2d") {
    // Righe senza dato reale (null) non vengono stampate: niente "0", "—" o
    // "dato non disponibile" presentati come valori.
    serviceSummaryConfig.admin = [{
      l: "Famiglie stimate",
      v: uniqueFamiliesUndetermined ? UNIQUE_HOUSEHOLDS_NOT_DETERMINABLE_LABEL : Number(estimatedFamiliesForSummary) > 0 ? formatNumber(estimatedFamiliesForSummary) : null,
      src: familiesSourceLabel
    }, {
      l: "Popolazione stimata",
      v: populationForPdf != null ? formatNumber(populationForPdf) : null,
      src: familiesSourceLabel
    }, {
      l: "Superficie analizzata",
      v: d2dAreaKm2 ? formatAreaKm2(d2dAreaKm2) : null,
      src: "Dati geografici / PostGIS"
    }, {
      l: "Densità media",
      v: d2dAvgDensity ? `${formatNumber(d2dAvgDensity)} ab./km²` : null,
      src: ISTAT_HOUSEHOLDS_SHORT
    }, territoryCountForPdf];
    serviceSummaryConfig.sources = d2dSummarySources;
  }
  const fieldCard = ({
    l,
    v,
    src,
    c = C.white
  }) => <div key={l} style={{
    padding: "10px 11px",
    background: "rgba(255,255,255,.04)",
    borderRadius: 10,
    border: "1px solid rgba(255,255,255,.055)"
  }}>
      <div style={{
      display: "flex",
      alignItems: "center",
      fontFamily: F.sans,
      fontSize: 8,
      color: "rgba(255,255,255,.34)",
      textTransform: "uppercase",
      letterSpacing: ".05em",
      marginBottom: 4
    }}>
        <span>{l}</span>
        <KpiTooltip term={l.split(" ")[0]} style={{
        marginLeft: 4
      }} />
      </div>
      <div style={{
      fontFamily: F.sans,
      fontSize: 13,
      fontWeight: 800,
      color: c
    }}>{v || "Dato non disponibile"}</div>
      {src && <div style={{
      fontFamily: F.sans,
      fontSize: 8,
      color: "rgba(255,255,255,.26)",
      marginTop: 4
    }}>{cleanSource(src)}</div>}
    </div>;
  const slug = value => (value || "preventivo").toString().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  const quoteDate = new Date().toISOString().slice(0, 10);
  const pdfFileName = `Preventivo-VolantiniPro-${slug(mainAreaLabel)}-${quoteDate}.pdf`;
  const pdfMunicipalities = (() => {
    if (isMunicipalityMode) {
      // Dati reali già calcolati per comune in Step2 (data.zonesAllocation),
      // non una divisione uniforme in parti uguali — vedi zoneAllocs sopra.
      if (zoneAllocs.length > 0) {
        const totalReq = zoneAllocs.reduce((a, z) => a + (z.requiredFlyers || 0), 0);
        return zoneAllocs.map(alloc => ({
          name: alloc.name,
          type: territoryTypeLabel(alloc),
          status: alloc.allocationStatus === "full" ? "Selezionato – copertura completa" : alloc.allocationStatus === "partial" ? "Selezionato – copertura parziale" : "Non coperto dal budget attuale",
          estimatedFlyers: alloc.assignedFlyers,
          coveragePct: alloc.coveragePercent,
          contributionPct: totalReq > 0 ? Math.round(alloc.requiredFlyers / totalReq * 100) : null
        }));
      }
      // Fallback solo per campagne salvate prima che zonesAllocation fosse
      // valorizzato in modalità Comuni. Regola 2026-11-22: senza dati reali non
      // si inventano copertura 100% ne' ripartizione in parti uguali.
      const muns = data.selectedComuni?.length ? data.selectedComuni : data.selectedMunicipalities?.length ? data.selectedMunicipalities : selectedZoneNames.length ? selectedZoneNames : [data.cityName || mainAreaLabel].filter(Boolean);
      const munRec = kpis.recommendedFlyers || requiredQty || null;
      const munCov = muns.length === 1 ? kpis.coverage ?? null : null;
      return muns.map((name, i) => ({
        name: step4AreaLabel(name),
        status: "Selezionato",
        estimatedFlyers: muns.length === 1 && munRec != null ? Math.round(munRec) : null,
        coveragePct: munCov,
        contributionPct: muns.length === 1 ? 100 : null
      }));
    }
    return breakdownRows.map(row => ({
      name: row.name,
      type: territoryTypeLabel(row.alloc || row),
      // 0 volantini assegnati = territorio non raggiunto, non "copertura parziale".
      status: row.selectedRow && Number(row.estimatedFlyers) > 0 ? row.alloc?.allocationStatus === "full" || row.coveragePercent >= 100 ? "Selezionato – copertura completa" : "Selezionato – copertura parziale" : "Non coperto dal budget attuale",
      estimatedFlyers: row.estimatedFlyers,
      coveragePct: row.coveragePercent,
      contributionPct: row.contribution
    }));
  })();
  const pdfPlanningRows = selDays.map(k => {
    const p = pairsData[k] || null;
    const pts = k.split("-");
    return {
      date: `${pts[2]} ${MONTHS_SHORT[parseInt(pts[1], 10) - 1]}`,
      pair: p
    };
  });
  // Stato reale (quoteStatus.js): stimato -> confermato dal cliente (pending_review) -> campagna confermata.
  const quoteStatus = resolveQuoteStatus({ isQuick, sent, campaignStatus: savedCampaign?.status || null });
  // Prezzo medio = totale distribuzione / quantita' (tariffe per zona): riconciliabile con il totale.
  const distributionAverageUnitPrice = averageUnitPrice(baseCost, flyerQty);
  const quotePdfData = {
    quoteId: data.quoteId || data.id,
    generatedAt: new Date().toISOString(),
    status: quoteStatus.label,
    statusKey: quoteStatus.key,
    statusDisclaimer: quoteStatus.disclaimer,
    service: tLabel,
    // Dati aziendali: SOLO quelli realmente configurati (nessun dato inventato).
    // P.IVA / ragione sociale / sede non sono disponibili nel progetto -> omessi.
    contact: {
      name: "VolantiniPro",
      site: "www.volantinipro.it",
      email: SUPPORT_EMAIL || null,
      phone: SUPPORT_WHATSAPP || null
    },
    client: {
      name: clientForm.nome || null,
      company: clientForm.azienda || null,
      email: clientForm.email || null,
      phone: clientForm.telefono || null
    },
    campaign: {
      variant: svcType === "d2d" ? data.distributionVariant || data.residentialType || data.coverageType || "Copertura residenziale" : null,
      quantity: flyerQty,
      printingSelected,
      format: (data.flyerFormat || data.format || "").toUpperCase(),
      grammage: flyW !== "-" ? flyW : null,
      paperType: data.printing?.paperType || null,
      orientation: data.printing?.orientation || null,
      sides: data.printing?.sides || null,
      color: data.printing?.color || null,
      radiusKm: (isMunicipalityMode || data.areaMode === "cap") ? null : (data.radius || null),
      materialStatus: alreadyPrinted ? "già stampato" : "Da produrre",
      graphicStatus: data.graphicsReady === true || data.designReady === true ? "File disponibile" : data.needGraphic || productionServices.includes("grafica") ? "File da preparare" : "Non specificato",
      plan: subL,
      campaignsPerMonth: data.subscription && data.subscription !== "single" ? data.campaignsPerMonth || 1 : null,
      duration: data.subscription && data.subscription !== "single" ? subL : null,
      areaMode: data.areaMode || null
    },
    business: isB2B ? {
      targets: (data.distributionTargets || []).map(businessCategoryLabel),
      objective: businessOptionLabel(BUSINESS_OBJECTIVES, data.businessCampaignObjective),
      deliveryMethod: businessOptionLabel(BUSINESS_DELIVERY_METHODS, data.businessDeliveryMethod),
      preferredRecipient: businessOptionLabel(BUSINESS_RECIPIENTS, data.businessPreferredRecipient),
      selectedActivities: (data.selectedOperationalPois || []).map(point => ({
        name: point.name,
        category: point.category,
        address: point.address || null,
        copies: point.copies ?? null,
        source: point.source || null
      })),
      materialPlan: step4BusinessMaterialPlan,
      operationalPlan: step4BusinessOperationalPlan,
      proofs: (data.businessProofs || []).map(value => businessOptionLabel(BUSINESS_PROOF_OPTIONS, value)),
      materialLocation: businessOptionLabel(BUSINESS_MATERIAL_LOCATIONS, data.businessMaterialLocation),
      preferredPeriod: [data.businessPreferredStartDate, data.businessCompleteBy].filter(Boolean).join(" → ") || null,
      notes: data.businessNotes || null
    } : null,
    area: {
      mainArea: mainAreaLabel,
      areaMode: data.areaMode || "comune",
      selectedCaps: data.selectedCaps || [],
      capAnalysis: data.capAnalysis || [],
      radiusKm: isMultiZoneQuote || isMunicipalityMode || data.areaMode === "cap" ? null : data.radius,
      coveredAreaKm2: isMultiZoneQuote ? null : kpis.area || (selZ.length ? Math.round(selZ.reduce((a, z) => a + z.area, 0) * 10) / 10 : null),
      // Raggio/multi-PV: comuni coinvolti (i NIL valgono Milano), non solo il comune di partenza.
      selectedMunicipalities: isMultiZoneQuote || territoryCounts ? summaryMunicipalityNames : selectedZoneNames,
      territoryCounts: territoryCounts ? {
        municipalityCount: territoryCounts.municipalityCount,
        nilCount: territoryCounts.nilCount,
        territoryCount: territoryCounts.territoryCount,
        summary: territoryCounts.summary || null
      } : null,
      selectionMode: data.allocationMode === "manual" ? "Manuale" : "Auto"
    },
    outputs: {
      estimatedFamilies: svcType === "d2d" ? estimatedFamiliesForSummary : null,
      // PDF: stato esplicito al posto del numero quando le famiglie uniche dei PV non sono determinabili.
      estimatedFamiliesNote: uniqueFamiliesUndetermined ? UNIQUE_HOUSEHOLDS_NOT_DETERMINABLE_LABEL : null,
      uniqueFamiliesStatus: isMultiZoneQuote ? multiZoneSummary.uniqueFamiliesStatus : null,
      estimatedPopulation: svcType === "d2d" ? populationForPdf : null,
      populationEstimateNote: isMultiZoneQuote && personsEstimate?.method === "istat_ratio_per_pv" ? personsSourceLabel : null,
      estimatedCoverage: svcType === "d2d" ? coverageForSummary : null,
      recommendedFlyers: svcType === "d2d" && Number(requiredQty) > 0 ? requiredQty : null,
      fullCoverageFlyers: svcType === "d2d" ? requiredQty ?? null : null,
      insertedFlyers: flyerQty,
      remainingFlyers: quantityIsSufficient == null ? null : quantityIsSufficient ? remainingQty : 0,
      missingFlyers: missingQty,
      coverageStatus: quantityIsSufficient == null ? "unavailable" : quantityIsSufficient ? "sufficient" : "partial",
      selectedActivities: isB2B ? step4BusinessMaterialPlan?.selectedActivities : null,
      materialsRequired: isB2B ? step4BusinessMaterialPlan?.materialsRequired : null,
      materialsRemaining: isB2B ? step4BusinessMaterialPlan?.materialsRemaining : null,
      materialsMissing: isB2B ? step4BusinessMaterialPlan?.materialsMissing : null
    },
    coverageStrategy,
    quantityExplanation: quantityIsSufficient == null ? "Copertura e fabbisogno non disponibili: completa l'analisi territoriale nello Step 2." : quantityIsSufficient ? coverageStrategy === "extra_frequency" && hasSurplusQty ? "Il comune selezionato risulta coperto al 100%. La quantità eccedente sarà utilizzata per rinforzare la distribuzione nelle zone a maggiore densità o secondo passaggio operativo." : "La quantità consigliata copre l'area selezionata. Eventuali volantini residui possono essere usati per ampliare il raggio, aggiungere comuni vicini o mantenere una scorta operativa." : `La quantità inserita non copre completamente l'area selezionata. Mancano ${missingQty.toLocaleString("it-IT", {
      useGrouping: true
    })} volantini per raggiungere la copertura stimata.`,
    municipalities: isMultiZoneQuote && multiPvPlan?.ready
      ? multiPvPlan.rows.flatMap(pv => pv.municipalities.map(c => ({
        name: `${pv.name} / ${c.name}`,
        status: 'Territorio assegnato',
        estimatedFlyers: c.quantity,
        // Non arrotondate qui: il PDF scrive "<1%" per quote > 0 ma sotto l 1%,
        // invece di uno "0%" che sembra un dato nullo.
        coveragePct: c.families > 0 ? Math.min(100, c.quantity / c.families * 100) : null,
        contributionPct: pv.quantity > 0 ? c.quantity / pv.quantity * 100 : null,
      })))
      : isMultiZoneQuote ? [] : pdfMunicipalities,
    pointOfSaleBreakdown: isMultiZoneQuote && multiPvPlan?.ready ? {
      method: multiPvPlan.method,
      totalFamilies: multiPvPlan.totalFamilies,
      overlapCells: multiPvPlan.overlapCells,
      capacityWarnings: multiPvPlan.capacityWarnings,
      rows: multiPvPlan.rows,
    } : null,
    scores: (serviceSummaryConfig.scores || []).filter(s => s?.v != null).map(s => ({
      label: s.l,
      value: s.v,
      description: s.d
    })),
    adminInfo: (serviceSummaryConfig.admin || []).filter(i => i?.v).map(i => ({
      label: i.l,
      value: i.v
    })),
    omi: svcType === "d2d" && step4Omi?.available ? {
      municipality: step4Omi.municipality,
      zone_name: step4Omi.zone_name,
      values: step4Omi.values || [],
      source: step4Omi.source || "Agenzia delle Entrate – OMI"
    } : null,
    extras: selectedExtras.map(e => ({
      id: e.id,
      label: e.label,
      description: e.description,
      price: e.price,
      status: e.status === "included" ? "Incluso" : "Selezionato"
    })),
    aiAnalysis: {
      enabled: selectedExtras.some(e => e.id === "ai_analysis"),
      serviceType: svcType,
      mainArea: mainAreaLabel
    },
    planning: {
      selectedDates: pdfPlanningRows.map(r => r.date),
      availabilityLabel: disc > 0 ? "Smart Pairing confermato dal backend" : "Smart Pairing non disponibile per questa configurazione.",
      smartPairingApplied: disc > 0,
      smartPairingDiscountPct: disc > 0 ? disc : null,
      operationalWaypoints: plannedGpsPoints,
      compatibleZone: pdfPlanningRows.find(r => r.pair)?.pair ? `${pdfPlanningRows.find(r => r.pair).pair.zone} – ${pdfPlanningRows.find(r => r.pair).pair.type === "same" ? "stessa zona" : "zona vicina"}` : null
    },
    pricing: {
      lines: [h2hQuoteDetail ? {
        label: `Distribuzione ${tLabel}`,
        detail: h2hQuoteDetail.calculation,
        quantity: h2hQuoteDetail.totalHours,
        quantityLabel: `${h2hQuoteDetail.operators} ${h2hQuoteDetail.operators === 1 ? "operatore" : "operatori"} · ${h2hQuoteDetail.totalHours} ore`,
        unitPrice: H2H_HOURLY_RATE_EUR,
        unitPriceLabel: `${formatQuoteCurrency(H2H_HOURLY_RATE_EUR, 2)}/ora`,
        total: baseCost
      } : {
        label: `Distribuzione ${tLabel}`,
        detail: `${flyerQty.toLocaleString("it-IT", {
          useGrouping: true
        })} ${isB2B ? "materiali" : "volantini"} - prezzo medio ${distributionAverageUnitPrice != null ? eur4(distributionAverageUnitPrice) : "n.d."}`,
        quantity: flyerQty,
        unitPrice: distributionAverageUnitPrice,
        unitPriceLabel: distributionAverageUnitPrice != null ? `${eur4(distributionAverageUnitPrice)} medio` : null,
        total: baseCost
      }],
      notes: !h2hQuoteDetail && distributionAverageUnitPrice != null ? [`Prezzo unitario medio: ${eur4(distributionAverageUnitPrice)} = totale distribuzione ${eur(baseCost)} / ${flyerQty.toLocaleString("it-IT", { useGrouping: true })} ${isB2B ? "materiali" : "volantini"}. Le tariffe dipendono dalla zona: il prezzo per volantino è una media, non una tariffa unica.`] : h2hQuoteDetail ? [`Volantini stimati: circa ${formatFlyersRange(h2hQuoteDetail.flyersRange)} (${H2H_FLYERS_ESTIMATE_NOTE}).`, ...(h2hQuoteDetail.travelNote ? [`${h2hQuoteDetail.travelNote}: il totale non lo comprende.`] : [])] : [],
      subtotal: baseCost,
      extras: distributionExtras.map(e => ({
        label: e.label,
        amount: e.price,
        status: e.status
      })),
      discounts: [disc > 0 ? {
        label: `Smart Pairing -${disc}%`,
        amount: smartPairingDiscount,
        percentage: disc
      } : null, subDiscPct > 0 ? {
        label: `Piano -${subDiscPct}%`,
        amount: planDiscountAmount,
        percentage: subDiscPct
      } : null].filter(Boolean),
      total,
      // Prezzo finale coerente con la UI Step 4: distribuzione + stampa
      // selezionata + grafica selezionata. La stampa resta INDICATIVA (da
      // confermare in tipografia) ma e' inclusa nel totale mostrato.
      grandTotal,
      vatSummary: multiPvVatSummary,
      printingLine: (printingSelected && printPriceKnown) ? {
        label: "Stampa indicativa",
        amount: printingLinePrice,
        note: "da confermare con la tipografia",
        indicative: true,
        inTotal: true
      } : null,
      // Grafica: 3 stati espliciti
      //  - non richiesta            -> "File fornito dal cliente — €0"
      //  - richiesta, non scelta    -> "Grafica non inclusa"
      //  - richiesta e scelta       -> "Grafica richiesta — €79,00"
      graphicLine: !artworkRequired
        ? { label: "Grafica", note: "File fornito dal cliente", amount: 0, inTotal: false }
        : (artworkSelected
          ? { label: "Grafica richiesta", amount: graphicLinePrice, inTotal: true }
          : { label: "Grafica", note: "non inclusa", amount: null, inTotal: false }),
      // Elenco servizi realmente presenti nell'ordine (Parte E del ticket).
      services: [
        { label: `Distribuzione ${tLabel}`, amount: baseCost },
        ...distributionExtras.map(e => ({ label: e.label, amount: e.price })),
        ...((printingSelected && printPriceKnown) ? [{ label: "Stampa materiale (indicativa)", amount: printingLinePrice, indicative: true }] : []),
        ...((artworkRequired && artworkSelected) ? [{ label: "Grafica", amount: graphicLinePrice }] : []),
      ],
      printing: printingExtra ? {
        label: "Stampa indicativa",
        amount: printPriceKnown ? printQuote.customerPrice : null,
        priceStatus: printQuote.priceStatus,
        note: printPriceKnown
          ? "Stampa indicativa — da confermare in tipografia"
          : "Configurazione da verificare con VolantiniPro"
      } : null
    },
    sources: svcType === "d2d" ? d2dSummarySources : serviceSummaryConfig.sources || []
  };
  function handleDownloadPdf() {
    if (pdfBusy) return;
    if (isMultiZoneQuote && !multiPvPlan?.ready) {
      setPdfError('Dati territoriali mancanti: impossibile creare un PDF con importi non verificati.');
      return;
    }
    console.info("[QUOTE_PDF_BUTTON_CLICKED]", {
      area: mainAreaLabel
    });
    console.info("[QUOTE_PDF_DATA_SOURCE]", {
      source: "step4_quote_data",
      areaMode: data.areaMode || data.searchMode || null
    });
    if (import.meta.env.DEV) {
      console.log("[PDF_QUOTE_DATA_SOURCE]", {
        mode: data.searchMode,
        areaMode: data.areaMode
      });
      console.log("[PDF_MODE]", isMunicipalityMode ? "municipality" : "radius");
      console.log("[PDF_FINAL_AREA]", quotePdfData.area?.mainArea);
      console.log("[PDF_FINAL_COMMUNES]", quotePdfData.area?.selectedMunicipalities);
      console.log("[PDF_FINAL_FAMILIES]", quotePdfData.outputs?.estimatedFamilies);
      console.log("[PDF_FINAL_RECOMMENDED_FLYERS]", quotePdfData.outputs?.recommendedFlyers);
      console.log("[PDF_SELECTED_EXTRAS]", quotePdfData.extras?.map(e => e.id));
      console.log("[PDF_TOTAL]", quotePdfData.pricing?.total);
      console.log("[PDF_COVERAGE_STRATEGY]", quotePdfData.coverageStrategy);
    }
    setPdfBusy(true);
    setPdfError("");
    try {
      downloadQuotePdf(quotePdfData, pdfFileName);
      console.info("[QUOTE_PDF_GENERATED]", {
        fileName: pdfFileName,
        area: quotePdfData.area?.mainArea
      });
    } catch (err) {
      console.warn("[QUOTE_PDF_ERROR]", {
        message: err?.message || String(err)
      });
      setPdfError("Non è stato possibile scaricare il PDF. Riprova oppure contatta l’assistenza.");
    } finally {
      setPdfBusy(false);
    }
  }
  function redirectToLoginAfterExpiredSession() {
    try {
      localStorage.setItem("volantinipro_return_to", "step4");
      localStorage.setItem("volantinipro_pending_action", "confirm_campaign");
      localStorage.setItem("volantinipro_pending_campaign_draft", JSON.stringify(data));
    } catch {}
    console.warn("[CAMPAIGN_SAVE_BLOCKED_EXPIRED_SESSION]");
    console.warn("[AUTH_RELOGIN_REQUIRED]", {
      returnTo: "step4"
    });
    setCampaignSaveError(AUTH_EXPIRED_MESSAGE);
    setConfirmSyncStatus(AUTH_EXPIRED_MESSAGE);
    setShowLoginRequired(true);
    setSent(false);
    setSavingCampaign(false);
    const u = "login?context=customer&returnTo=" + encodeURIComponent("/configuratore?step=4");
    if (onNav) onNav(u);
    else if (onHome) onHome(u);
    else window.location.href = "/" + u;
  }
  // Payload della richiesta, condiviso da "Conferma e avvia la campagna" e da
  // "Invia preventivo via email" (P2): stessi dati, cambia solo request_stage.
  function buildCampaignRequestPayload(requestStage) {
      // Zone strutturate per comune/sotto-zona, non solo il nome nel title/city: source
      // of truth per campaign_zones lato Edge Function. Preserva l'identita' territoriale
      // end-to-end: NIL resta NIL, Radius resta Radius con centro e raggio in metri,
      // Comune resta Comune.
      const searchPointLat = Number(data.selectedSearchPoint?.lat ?? data.center?.lat ?? data.searchedLocationCoords?.lat);
      const searchPointLng = Number(data.selectedSearchPoint?.lng ?? data.center?.lng ?? data.searchedLocationCoords?.lng);
      const hasSearchPoint = Number.isFinite(searchPointLat) && Number.isFinite(searchPointLng);
      const radiusMeters = Number.isFinite(Number(data.radiusKm)) ? Math.round(Number(data.radiusKm) * 1000) : (Number.isFinite(Number(data.radius)) ? Math.round(Number(data.radius) * 1000) : null);
      const isRadiusCampaign = !isMunicipalityMode && (Boolean(radiusMeters) || data.areaMode === "radius");

      const campaignZonesPayload = isMultiZoneQuote ? buildMultiZoneCampaignZonesPayload(multiZoneSummary) : zoneAllocs.length > 0
        ? zoneAllocs.map((z, idx) => {
            const zLat = Number.isFinite(Number(z.lat ?? z.centerLat)) ? Number(z.lat ?? z.centerLat) : (hasSearchPoint ? searchPointLat : null);
            const zLng = Number.isFinite(Number(z.lng ?? z.centerLng)) ? Number(z.lng ?? z.centerLng) : (hasSearchPoint ? searchPointLng : null);
            const zRadius = Number.isFinite(Number(z.radius_m)) ? Number(z.radius_m) : (isRadiusCampaign ? radiusMeters : null);
            const zType = z.territory_type || (isRadiusCampaign ? 'radius' : (step4AnalysisLevel === 'nil' || z.isNil ? 'nil' : 'comune'));
            const zGeom = z.polygon_geojson || z.geometry || z.geometry_geojson || null;
            return {
              municipality: step4AreaLabel(z.name) || `Zona ${idx + 1}`,
              quantity: Number(z.assignedFlyers ?? z.requiredFlyers ?? 0) || 0,
              priority: idx + 1,
              lat: zLat,
              lng: zLng,
              radius_m: zRadius,
              territory_type: zType,
              parent_municipality: z.parent_municipality || data.cityName || data.comune || null,
              address_label: z.address_label || data.selectedSearchPoint?.label || data.searchedLocation || null,
              polygon_geojson: zGeom,
            };
          })
        : selectedZoneNames.map((name, idx) => {
            const zType = isRadiusCampaign ? 'radius' : (step4AnalysisLevel === 'nil' ? 'nil' : 'comune');
            return {
              municipality: name,
              quantity: selectedZoneNames.length > 0 && Number.isFinite(flyerQty)
                ? Math.round(flyerQty / selectedZoneNames.length)
                : null,
              priority: idx + 1,
              lat: hasSearchPoint ? searchPointLat : null,
              lng: hasSearchPoint ? searchPointLng : null,
              radius_m: isRadiusCampaign ? radiusMeters : null,
              territory_type: zType,
              parent_municipality: data.cityName || data.comune || null,
              address_label: data.selectedSearchPoint?.label || data.searchedLocation || null,
              polygon_geojson: null,
            };
          });

      const quotePayload = {
        title: `Campagna Preventivo (${clientForm.nome})`,
        service_type: svcType,
        status: "pending_review",
        city_name: isB2B ? data.businessZone || data.cityName || mainAreaLabel : data.cityName || data.searchedLocation || mainAreaLabel,
        zone_ids: isMultiZoneQuote ? [...new Set(multiZoneSummary.zones.flatMap(z => z.source?.selected || []))] : zones,
        campaignZones: campaignZonesPayload,
        flyer_quantity: flyerQty,
        flyer_format: data.flyerFormat,
        start_date: data.startDate || data.campaignPeriodStart || null,
        end_date: data.endDate || data.campaignPeriodEnd || null,
        client_name: clientForm.nome,
        client_email: clientForm.email,
        client_phone: clientForm.telefono,
        company_name: clientForm.azienda,
        smart_pairing_discount: disc,
        // total_amount = importo distribuzione pagabile ora via bonifico
        // (stampa/grafica confermate e fatturate separatamente — P1 STAMPA
        // SEPARATA). metadata.grand_total = prezzo finale mostrato al cliente
        // in Step 4 e nel PDF (distribuzione + stampa indicativa + grafica).
        total_amount: Number(total.toFixed(2)),
        metadata: {
          grand_total: grandTotal,
          zona: mainAreaLabel,
          comune: data.cityName || data.comune || selectedZoneNames[0] || null,
          mode: isMultiZoneQuote ? "multi_zone" : data.searchMode || data.areaMode || "configurator",
          ...(isMultiZoneQuote ? { multi_zone: buildMultiZoneMetadata(multiZoneSummary) } : {}),
          famiglie: estimatedFamiliesForSummary,
          persone: kpisPopulation,
          copertura_pct: coverageForSummary,
          comuni_count: kpisComuniCount,
          selected_comuni: selectedZoneNames,
          volantini_necessari: requiredQty || null,
          volantini_inseriti: flyerQty,
          volantini_extra: remainingQty,
          volantini_mancanti: missingQty,
          formato: data.flyerFormat,
          materiale: alreadyPrinted ? "già stampato" : "Da produrre",
          piano: subL,
          servizi_extra: selectedExtras.map(e => ({ id: e.id, label: e.label, price: e.price || 0 })),
          selected_dates: selDays,
          extra_services: selectedExtras.map(e => e.id),
          pricing: quotePdfData.pricing,
          service_kpis: kpis,
          quote_summary: quotePdfData,
          dashboard_kpis: { families: estimatedFamiliesForSummary, population: kpisPopulation, coverage: coverageForSummary, comuniCount: kpisComuniCount, requiredFlyers: requiredQty || null },
          operational_waypoints: plannedGpsPoints,
          source: data.quickSource || "configurator",
          printing: {
            enabled: Boolean(data.printing?.enabled),
            // Ticket §4 — STAMPA e GRAFICA salvate SEPARATAMENTE:
            printing_selected: printingSelected,
            printing_price: printingSelected && printPriceKnown ? printQuote.customerPrice : null,
            artwork_required: artworkRequired,
            artwork_selected: artworkSelected,
            artwork_price: artworkSelected ? GRAPHIC_SERVICE_PRICE : (artworkRequired ? null : 0),
            specs: {
              format: data.printing?.format || null,
              orientation: data.printing?.orientation || null,
              paperType: data.printing?.paperType || null,
              grammage: data.printing?.grammage || null,
              sides: data.printing?.sides || null,
              color: data.printing?.color || null,
              fold: data.printing?.folding || null,
              artworkStatus: data.printing?.artworkStatus || null,
              artwork: data.printing?.artwork || {
                status: data.printing?.artworkStatus === "da_creare" ? "NEEDS_DESIGN" : "READY",
                graphicServiceRequested: data.printing?.artworkStatus === "da_creare",
                graphicPriceStatus: data.printing?.artworkStatus === "da_creare" ? "AVAILABLE" : "NOT_REQUIRED",
                required: artworkRequired,
                selected: artworkSelected,
                price: artworkSelected ? GRAPHIC_SERVICE_PRICE : (artworkRequired ? null : 0)
              },
              graphicPrice: artworkSelected ? GRAPHIC_SERVICE_PRICE : null,
              notes: data.printing?.notes || null
            },
            estimatedPrice: printingSelected && printPriceKnown ? printQuote.customerPrice : null,
            priceStatus: printingSelected ? printQuote.priceStatus : null,
            marketBasePrice: printingSelected && printPriceKnown ? printQuote.basePrintPrice : null,
            marketSource: printingSelected && printPriceKnown ? printQuote.source : null,
            definitivePrice: null,
            status: printingSelected ? "REQUESTED" : "NOT_REQUESTED"
          }
        }
      };

      const payload = isB2B ? buildOnProjectPayload(quotePayload, data) : quotePayload;
      return { ...payload, metadata: { ...(payload.metadata || {}), request_stage: requestStage } };
  }

  // Salvataggio con timeout (20 s) e chiave di idempotenza: un "Riprova" dopo
  // timeout restituisce la richiesta gia' salvata. Solo un ID reale del database.
  async function saveCampaignRequest(payload, keyStore, { slowNotice = false } = {}) {
    const request = { ...payload, client_request_id: keyStore.keyFor(campaignRequestSignature(payload)) };
    const slowTimer = slowNotice ? setTimeout(() => setSaveSlowNotice(CAMPAIGN_SAVE_SLOW_MESSAGE), CAMPAIGN_SAVE_SLOW_NOTICE_MS) : null;
    let res;
    try {
      res = await withCampaignSaveTimeout(submitPublicCampaign(request));
    } finally {
      if (slowTimer) clearTimeout(slowTimer);
      if (slowNotice) setSaveSlowNotice(null);
    }
    if (res?.error) throw new Error(res.error.message || "Errore API Edge Function");
    const savedRow = res?.data?.campaign || {};
    if (!savedRow.id) throw new Error("Il server non ha restituito l'ID della richiesta.");
    keyStore.reset();
    return savedRow;
  }

  // "Invia preventivo via email": registra la richiesta (stato preventivo_inviato)
  // e lascia al server l'invio delle email, come per la conferma.
  async function handleSendQuoteRequest({ nome, email }) {
    if (!hasSupabaseConfig()) return { ok: false, message: "Servizio non disponibile in questo ambiente." };
    try {
      const base = buildCampaignRequestPayload("preventivo_inviato");
      const payload = { ...base, title: `Preventivo inviato via email (${nome})`, client_name: nome, client_email: email };
      const savedRow = await saveCampaignRequest(payload, emailRequestKeysRef.current);
      return { ok: true, id: savedRow.id };
    } catch (err) {
      console.warn("Quote email request save failed", err);
      logError({
        category: ERROR_CATEGORIES.SUBMIT_CAMPAIGN,
        module: "Step4.handleSendQuoteRequest",
        message: err?.message || "Salvataggio richiesta preventivo fallito",
        severity: ERROR_SEVERITY.ERROR,
      });
      return {
        ok: false,
        message: isCampaignSaveTimeout(err)
          ? err.message
          : "Non siamo riusciti a registrare la richiesta. Premi «Riprova»: se era già stata salvata non verrà duplicata.",
      };
    }
  }

  async function handleConfirmCampaign() {
    // Una sola campagna per preventivo: niente secondo invio in corso o dopo il salvataggio.
    if (!canConfirm || campaignSaveInFlightRef.current || sent || savedCampaign?.id) return;

    // Validazione form
    if (!clientForm.nome || !clientForm.email) {
      setCampaignSaveError("Compila Nome e Email per procedere.");
      return;
    }

    campaignSaveInFlightRef.current = true;
    setSavingCampaign(true);
    setCampaignSaveError(null);
    setShowLoginRequired(false);

    try {
      setConfirmSyncStatus("Inoltro richiesta in corso...");
      const payload = buildCampaignRequestPayload("conferma_avvio");

      if (!hasSupabaseConfig()) {
        setSent(true);
        setSavingCampaign(false);
        return;
      }

      const savedRow = await saveCampaignRequest(payload, confirmRequestKeysRef.current, { slowNotice: true });
      const id = savedRow.id;
      // Salvataggio riuscito: via "Inoltro richiesta in corso…", si mostra la conferma con l'ID.
      setConfirmSyncStatus("");
      setSavedCampaign(savedRow);
      setSent(true);
      setData?.((prev) => ({ ...prev, quoteSubmitted: true }));
      try { window.sessionStorage.setItem("vp_quote_completed", "1"); } catch {}
      trackQuoteCompleted({
        campaignId: id || null,
        municipality: data.cityName || (typeof data.comune === "string" ? data.comune : null) || null,
        quantity: Number(data.qty || data.flyerQuantity || 0) || null,
        service: { d2d: "Door to Door", h2h: "Hand to Hand", b2b: "Negozi / B2B" }[data.type] || null,
      });

      try {
        localStorage.removeItem("volantinipro_return_to");
        localStorage.removeItem("volantinipro_pending_action");
        localStorage.removeItem("volantinipro_pending_campaign_draft");
      } catch {}

      // P0-A: submit-campaign-request salva sempre user_id = NULL per un
      // visitatore anonimo (nessun account creato in questo flusso). Senza
      // questo, la campagna resta invisibile per sempre nella Dashboard
      // Cliente. Salviamo qui SOLO id + email di questa specifica campagna:
      // al prossimo login/signup con quella email verificata, useCampagne.js
      // chiama claim_public_campaign(id) una volta sola per reclamarla — mai
      // un claim globale su tutte le campagne di quell'email.
      if (id) {
        try {
          localStorage.setItem("volantinipro_pending_campaign_claim", JSON.stringify({
            campaignId: id,
            clientEmail: clientForm.email,
          }));
        } catch {}
      }

      if (onCampaignSaved) onCampaignSaved(id, "payment");
    } catch (err) {
      console.warn("Campaign Supabase save failed", err);
      setCampaignSaveError(isCampaignSaveTimeout(err) ? err.message : "Errore durante il salvataggio della campagna: " + (err?.message || "Riprova più tardi."));
      setConfirmSyncStatus("Campagna non salvata.");
      logError({
        category: ERROR_CATEGORIES.SUBMIT_CAMPAIGN,
        module: "Step4.handleConfirmCampaign",
        message: err?.message || "Salvataggio campagna fallito",
        severity: ERROR_SEVERITY.ERROR,
      });
    } finally {
      campaignSaveInFlightRef.current = false;
      setSavingCampaign(false);
    }
  }
  const handleOpenSavedCampaign = () => {
    if (onHome) onHome("campaign", {
      campaignId: savedCampaign.id
    });else if (typeof onNav === "function") onNav("dashboard");else window.location.href = "/dashboard";
  };
  const handleLoginRequiredNavigation = () => {
    try {
      localStorage.setItem("volantinipro_return_to", "step4");
      localStorage.setItem("volantinipro_pending_action", "confirm_campaign");
      localStorage.setItem("volantinipro_pending_campaign_draft", JSON.stringify(data));
    } catch {}
    const u = "login?context=customer&returnTo=" + encodeURIComponent("/configuratore?step=4");
    if (onNav) onNav(u);
    else if (onHome) onHome(u);
    else window.location.href = "/" + u;
  };
  const secHead = (num, label, sub, c = col) => <div style={{
    display: "flex",
    alignItems: "center",
    gap: 10,
    marginBottom: 16,
    paddingBottom: 12,
    borderBottom: "1px solid rgba(255,255,255,.07)"
  }}>
      <div style={{
      width: 28,
      height: 28,
      borderRadius: 8,
      background: c,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontFamily: F.sans,
      fontSize: 13,
      fontWeight: 700,
      color: C.white,
      flexShrink: 0
    }}>{num}</div>
      <div>
        <div style={{
        fontFamily: F.serif,
        fontSize: 18,
        color: C.white
      }}>{label}</div>
        <div style={{
        fontFamily: F.sans,
        fontSize: 11,
        color: "rgba(255,255,255,.4)"
      }}>{sub}</div>
      </div>
    </div>;
  if (isB2B) return <Step4BusinessRequest data={data} clientForm={clientForm} setClientForm={setClientForm} canConfirm={canConfirm} confirmProblem={confirmProblem} savingCampaign={savingCampaign} saveError={campaignSaveError} saveNotice={saveSlowNotice || confirmSyncStatus} sent={sent} savedCampaignId={savedCampaign?.id || null} onConfirm={handleConfirmCampaign} onBack={onBack} onViewMap={area => {
    if (area) {
      const hasCoordinates = Number.isFinite(Number(area.lat)) && Number.isFinite(Number(area.lng)) && area.lat != null && area.lng != null;
      const mapCity = hasCoordinates ? { ...area, label: area.label || area.name } : null;
      setData(prev => ({ ...prev, city: mapCity, cityName: area.name, searchedLocation: area.name, selectedComuni: mapCity ? [mapCity] : [], selectedSearchPoint: null, searchMode: "municipality", zones: [], selectedZones: [], campaignZones: [], activeZoneId: null }));
    }
    onNav?.("step2");
  }} onHome={() => onNav?.("home")} />;
  return <div className="vp-step4-shell" style={{
    maxWidth: 1200,
    width: "100%",
    minWidth: 0,
    boxSizing: "border-box",
    margin: "0 auto",
    padding: isMobile ? "24px 12px 140px" : "28px 24px 140px"
  }}>
      <style>{`
        .vp-step4-columns > * { min-width:0; max-width:100%; }
        @media (max-width:760px) {
          .vp-step4-columns > * > * { min-width:0; max-width:100%; box-sizing:border-box; }
          .vp-step4-columns [data-testid="step4-multizone-summary"] { min-width:0; overflow-wrap:anywhere; }
          .vp-step4-columns .vp-step4-price-panel { min-width:0; max-width:100%; overflow-wrap:anywhere; }
          .vp-step4-price-panel .vp-step4-price-row { display:grid !important; grid-template-columns:minmax(0,1fr) minmax(0,auto); gap:8px; align-items:baseline; }
          .vp-step4-price-panel .vp-step4-price-row > * { min-width:0; }
          .vp-step4-price-panel .vp-step4-price-row > :last-child { text-align:right; overflow-wrap:anywhere; }
          .vp-step4-price-panel .vp-step4-investment-total { font-size:clamp(22px,6.8vw,30px) !important; letter-spacing:-.5px !important; }
        }
        .s4-kpi-card:hover { background: rgba(255,255,255,.07) !important; border-color: rgba(255,255,255,.15) !important; }
        .s4-svc-card { transition: transform .18s ease, box-shadow .18s ease; }
        .s4-svc-card:hover { transform: translateY(-2px); box-shadow: 0 8px 28px rgba(0,0,0,.4); }
        .s4-btn-green:hover:not(:disabled) { filter: brightness(1.08); transform: translateY(-1px); }
        .s4-btn-outline:hover { background: rgba(255,255,255,.07) !important; }
        .s4-step-chip { transition: background .15s; }
      `}</style>
      {activeDemoExtra && <div role="dialog" aria-modal="true" onClick={() => setActiveDemoId(null)} style={{
      position: "fixed",
      inset: 0,
      zIndex: 9000,
      padding: isMobile ? 14 : 28,
      background: "rgba(3,8,18,.78)",
      backdropFilter: "blur(14px)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center"
    }}>
          <div onClick={event => event.stopPropagation()} style={{
        width: "min(980px, 100%)",
        maxHeight: "90vh",
        overflow: "auto",
        borderRadius: 24,
        background: "linear-gradient(180deg,#101f35 0%,#07111f 100%)",
        border: "1px solid rgba(255,255,255,.12)",
        boxShadow: "0 32px 90px rgba(0,0,0,.55)",
        padding: isMobile ? 18 : 26
      }}>
            <div style={{
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: 18,
          marginBottom: 18
        }}>
              <div>
                <div style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "5px 10px",
              borderRadius: 999,
              background: "rgba(232,87,26,.12)",
              border: "1px solid rgba(232,87,26,.28)",
              color: C.orange,
              fontFamily: F.sans,
              fontSize: 10,
              fontWeight: 900,
              textTransform: "uppercase",
              letterSpacing: ".1em",
              marginBottom: 10
            }}>Anteprima demo</div>
                <h2 style={{
              margin: 0,
              fontFamily: F.serif,
              fontSize: isMobile ? 26 : 34,
              color: C.white,
              letterSpacing: "-.8px"
            }}>{activeDemoExtra.label}</h2>
                <p style={{
              margin: "8px 0 0",
              maxWidth: 680,
              fontFamily: F.sans,
              fontSize: 14,
              color: "rgba(255,255,255,.64)",
              lineHeight: 1.6
            }}>{svcCommercial[activeDemoExtra.id]?.demoText || activeDemoExtra.description} Preview basata sulla configurazione attuale: non attiva il servizio, non modifica il prezzo e non mostra dati operativi di una distribuzione gia eseguita.</p>
              </div>
              <button type="button" onClick={() => setActiveDemoId(null)} style={{
            width: 38,
            height: 38,
            borderRadius: 12,
            border: "1px solid rgba(255,255,255,.12)",
            background: "rgba(255,255,255,.05)",
            color: C.white,
            fontFamily: F.sans,
            fontSize: 20,
            cursor: "pointer",
            flexShrink: 0
          }}>x</button>
            </div>
            {renderExtraDemo(activeDemoExtra)}
            <div style={{
          display: "flex",
          justifyContent: "space-between",
          gap: 12,
          flexWrap: "wrap",
          marginTop: 20,
          paddingTop: 16,
          borderTop: "1px solid rgba(255,255,255,.08)"
        }}>
              <button type="button" onClick={() => setActiveDemoId(null)} style={{
            minHeight: 44,
            padding: "0 18px",
            borderRadius: 10,
            border: "1px solid rgba(255,255,255,.15)",
            background: "rgba(255,255,255,.05)",
            color: C.white,
            fontFamily: F.sans,
            fontSize: 13,
            fontWeight: 800,
            cursor: "pointer"
          }}>Chiudi</button>
              {isOptionalExtraSelected(activeDemoExtra) ? <button type="button" onClick={() => removeOptionalExtra(activeDemoExtra)} style={{
            minHeight: 44,
            padding: "0 18px",
            borderRadius: 10,
            border: "1px solid rgba(255,255,255,.14)",
            background: "rgba(255,255,255,.06)",
            color: "rgba(255,255,255,.82)",
            fontFamily: F.sans,
            fontSize: 13,
            fontWeight: 800,
            cursor: "pointer"
          }}>Rimuovi dal preventivo</button> : <button type="button" onClick={() => addOptionalExtra(activeDemoExtra.addId || activeDemoExtra.id)} style={{
            minHeight: 44,
            padding: "0 18px",
            borderRadius: 10,
            border: "none",
            background: "linear-gradient(135deg,#E8571A 0%,#D0450B 100%)",
            color: C.white,
            fontFamily: F.sans,
            fontSize: 13,
            fontWeight: 900,
            cursor: "pointer",
            boxShadow: "0 10px 26px rgba(232,87,26,.32)"
          }}>Aggiungi al preventivo</button>}
            </div>
          </div>
        </div>}
      {/* ── HERO DASHBOARD ── */}
      <div style={{
      borderRadius: 18,
      border: `1px solid ${col}2e`,
      background: `linear-gradient(135deg, ${col}12 0%, rgba(8,15,30,0) 100%)`,
      padding: isMobile ? "18px 16px" : "26px 28px",
      marginBottom: 20
    }}>
        <div style={{
        display: "flex",
        gap: 8,
        alignItems: "center",
        marginBottom: 12,
        flexWrap: "wrap"
      }}>
          <div style={{
          padding: "4px 12px",
          borderRadius: 100,
          background: `${col}22`,
          border: `1px solid ${col}44`,
          fontFamily: F.sans,
          fontSize: 11,
          fontWeight: 700,
          color: col
        }}>{cfg.icon} {tLabel}</div>
          {isQuick && <div style={{
          padding: "4px 10px",
          borderRadius: 100,
          background: "rgba(251,191,36,.12)",
          border: "1px solid rgba(251,191,36,.3)",
          fontFamily: F.sans,
          fontSize: 10,
          fontWeight: 800,
          color: C.yellow,
          textTransform: "uppercase"
        }}>Stima indicativa</div>}
          {sent && <div style={{
          padding: "4px 10px",
          borderRadius: 100,
          background: "rgba(46,204,138,.15)",
          border: "1px solid rgba(46,204,138,.35)",
          fontFamily: F.sans,
          fontSize: 10,
          fontWeight: 800,
          color: C.green
        }}>{quoteStatus.badge}</div>}
        </div>
        <div style={{
        fontFamily: F.sans,
        fontSize: 11,
        fontWeight: 800,
        color: col,
        textTransform: "uppercase",
        letterSpacing: ".1em",
        marginBottom: 8
      }}>La tua campagna è pronta</div>
        <div style={{
        fontFamily: F.serif,
        fontSize: isMobile ? 26 : 38,
        color: C.white,
        letterSpacing: "-1.2px",
        marginBottom: 12,
        lineHeight: 1.05
      }}>{mainAreaLabel || "Preventivo completo"}</div>
        {svcType === "d2d" ? <div style={{
        fontFamily: F.sans,
        fontSize: isMobile ? 13 : 15,
        color: "rgba(255,255,255,.75)",
        marginBottom: 20,
        lineHeight: 1.65,
        maxWidth: 680
      }}>
            L’area selezionata comprende circa{" "}
            <strong style={{
          color: C.green
        }}>{formatNumber(estimatedFamiliesForSummary, "—")} famiglie{isMultiZoneQuote ? " (uniche stimate, unione dei raggi)" : ""}</strong>
            {selectedZoneNames.length > 1 && <>{" "}nelle aree di <strong style={{
            color: col
          }}>{selectedZoneNames.length} {isMultiZoneQuote ? "punti vendita" : "comuni"}</strong></>}
            {". "}Con {formatNumber(flyerQty, "—")} volantini, la copertura operativa stimata è{" "}
            <strong style={{
          color: C.green
        }}>{coverageForSummary == null ? "dato non disponibile" : `${coverageForSummary}% del fabbisogno operativo`}</strong>.
          </div> : svcType === "h2h" ? <div style={{
        fontFamily: F.sans,
        fontSize: isMobile ? 13 : 15,
        color: "rgba(255,255,255,.75)",
        marginBottom: 20,
        lineHeight: 1.65
      }}>
            Campagna Hand to Hand su <strong style={{
          color: col
        }}>{mainAreaLabel}</strong>{" "}
            con <strong style={{
          color: C.blue
        }}>{formatNumber(kpis.poi)} punti di interesse</strong> e{" "}
            <strong style={{
          color: C.purple
        }}>{formatNumber(kpis.hotspotCount)} hotspot</strong> ad alto passaggio.
          </div> : <div style={{
        fontFamily: F.sans,
        fontSize: isMobile ? 13 : 15,
        color: "rgba(255,255,255,.75)",
        marginBottom: 20,
        lineHeight: 1.65
      }}>
            Campagna Business Distribution su <strong style={{
          color: col
        }}>{mainAreaLabel}</strong>{" "}
            con <strong style={{
          color: C.purple
        }}>{formatNumber(kpis.businesses)} attività</strong> rilevate nel territorio.
          </div>}
        <div style={{
        display: "grid",
        gridTemplateColumns: isMobile ? "repeat(2, minmax(0, 1fr))" : `repeat(${Math.min(5, 2 + (svcType === "d2d" ? 2 : 1))}, 1fr)`,
        gap: 12,
        marginBottom: 20
      }}>
          {svcType === "d2d" && <>
            <div style={{
            padding: "16px 14px",
            background: "rgba(46,204,138,.08)",
            borderRadius: 16,
            border: "1px solid rgba(46,204,138,.25)",
            boxShadow: "0 4px 15px rgba(0,0,0,0.15)"
          }}>
              <div style={{
              fontFamily: F.sans,
              fontSize: 10,
              fontWeight: 700,
              color: "rgba(255,255,255,.45)",
              marginBottom: 6,
              textTransform: "uppercase",
              letterSpacing: ".06em"
            }}>Famiglie</div>
              <div data-testid="step4-hero-families" style={uniqueFamiliesUndetermined ? {
              // Stato testuale: corpo ridotto, va a capo dentro il riquadro
              // (a 34 px "determinabili" allargava la colonna su mobile).
              fontFamily: F.sans,
              fontSize: 15,
              fontWeight: 800,
              color: C.green,
              lineHeight: 1.25,
              overflowWrap: "anywhere"
            } : {
              fontFamily: F.serif,
              fontSize: isMobile ? 26 : 34,
              fontWeight: 900,
              overflowWrap: "anywhere",
              color: C.green,
              letterSpacing: "-1px",
              lineHeight: 1
            }}>{familiesDisplay}</div>
            </div>
            <div style={{
            padding: "16px 14px",
            background: `${col}12`,
            borderRadius: 16,
            border: `1px solid ${col}35`,
            boxShadow: "0 4px 15px rgba(0,0,0,0.15)"
          }}>
              <div style={{
              fontFamily: F.sans,
              fontSize: 10,
              fontWeight: 700,
              color: "rgba(255,255,255,.45)",
              marginBottom: 6,
              textTransform: "uppercase",
              letterSpacing: ".06em"
            }}>Copertura</div>
              <div style={{
              fontFamily: F.serif,
              fontSize: isMobile ? 26 : 34,
              fontWeight: 900,
              overflowWrap: "anywhere",
              color: col,
              letterSpacing: "-1px",
              lineHeight: 1
            }}>{coverageForSummary == null ? "—" : `${coverageForSummary}%`}</div>
            </div>
          </>}
          {isH2H && <>
            <div style={{
            padding: "16px 14px",
            background: "rgba(96,165,250,.08)",
            borderRadius: 16,
            border: "1px solid rgba(96,165,250,.25)",
            boxShadow: "0 4px 15px rgba(0,0,0,0.15)"
          }}>
              <div style={{
              fontFamily: F.sans,
              fontSize: 10,
              fontWeight: 700,
              color: "rgba(255,255,255,.45)",
              marginBottom: 6,
              textTransform: "uppercase"
            }}>POI</div>
              <div style={{
              fontFamily: F.serif,
              fontSize: 34,
              fontWeight: 900,
              color: C.blue,
              letterSpacing: "-1px",
              lineHeight: 1
            }}>{formatNumber(kpis.poi) || "—"}</div>
            </div>
            <div style={{
            padding: "16px 14px",
            background: "rgba(167,139,250,.08)",
            borderRadius: 16,
            border: "1px solid rgba(167,139,250,.25)",
            boxShadow: "0 4px 15px rgba(0,0,0,0.15)"
          }}>
              <div style={{
              fontFamily: F.sans,
              fontSize: 10,
              fontWeight: 700,
              color: "rgba(255,255,255,.45)",
              marginBottom: 6,
              textTransform: "uppercase"
            }}>Hotspot</div>
              <div style={{
              fontFamily: F.serif,
              fontSize: 34,
              fontWeight: 900,
              color: C.purple,
              letterSpacing: "-1px",
              lineHeight: 1
            }}>{formatNumber(kpis.hotspotCount) || "—"}</div>
            </div>
          </>}
          <div style={{
          padding: "14px 12px",
          background: "rgba(255,255,255,.025)",
          borderRadius: 14,
          border: "1px solid rgba(255,255,255,.07)"
        }}>
            <div style={{
            fontFamily: F.sans,
            fontSize: 9,
            fontWeight: 700,
            color: "rgba(255,255,255,.35)",
            marginBottom: 5,
            textTransform: "uppercase",
            letterSpacing: ".06em"
          }}>Comuni</div>
            <div style={{
            fontFamily: F.serif,
            fontSize: 28,
            fontWeight: 900,
            color: "rgba(255,255,255,.72)",
            letterSpacing: "-1px",
            lineHeight: 1
          }}>{summaryMunicipalityCount ?? "—"}</div>
          </div>
          <div style={{
          padding: "14px 12px",
          background: "rgba(255,255,255,.025)",
          borderRadius: 14,
          border: "1px solid rgba(255,255,255,.07)"
        }}>
            <div style={{
            fontFamily: F.sans,
            fontSize: 9,
            fontWeight: 700,
            color: "rgba(255,255,255,.35)",
            marginBottom: 5,
            textTransform: "uppercase",
            letterSpacing: ".06em"
          }}>{isHandToHandQuote ? "Materiale" : "Volantini"}</div>
            <div style={{
            fontFamily: F.serif,
            fontSize: 28,
            fontWeight: 900,
            color: "rgba(255,255,255,.8)",
            letterSpacing: "-1px",
            lineHeight: 1
          }}>{flyerQty >= 1000 ? (flyerQty / 1000).toFixed(0) + "k" : flyerQty}</div>
          </div>
          <div style={{
          padding: "16px 14px",
          background: `${col}18`,
          borderRadius: 16,
          border: `1px solid ${col}55`,
          boxShadow: `0 6px 24px ${col}30`
        }}>
            <div style={{
            fontFamily: F.sans,
            fontSize: 9,
            fontWeight: 700,
            color: "rgba(255,255,255,.55)",
            marginBottom: 5,
            textTransform: "uppercase",
            letterSpacing: ".06em"
          }}>Prezzo finale</div>
            <div data-testid="step4-hero-price" style={{
            fontFamily: F.serif,
            // 360 px: a 28 px "€2797,24" usciva dal riquadro (colonna ~125 px)
            fontSize: isMobile ? 21 : 38,
            fontWeight: 900,
            color: col,
            letterSpacing: isMobile ? "-0.5px" : "-1.5px",
            lineHeight: 1.05,
            overflowWrap: "anywhere"
          }}>{eur(grandTotal)}</div>
            {printingSelected && printPriceKnown && <div style={{
            fontFamily: F.sans,
            fontSize: 9,
            fontWeight: 600,
            color: "rgba(255,255,255,.5)",
            marginTop: 5
          }}>Stampa indicativa ~{eur(printingLinePrice)} · da confermare</div>}
          </div>
        </div>
        {(selectedExtras.length > 0 || disc > 0) && <div style={{
        display: "flex",
        flexWrap: "wrap",
        gap: 6
      }}>
            {selectedExtras.map(e => <span key={e.id} style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 5,
          padding: "4px 10px",
          borderRadius: 100,
          background: "rgba(255,255,255,.06)",
          border: "1px solid rgba(255,255,255,.1)",
          fontFamily: F.sans,
          fontSize: 10,
          fontWeight: 600,
          color: "rgba(255,255,255,.72)"
        }}>{e.icon && <Step1Icon name={e.icon} size={11} color="rgba(255,255,255,.72)" />} {e.label}</span>)}
            {disc > 0 && <span style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 5,
          padding: "4px 10px",
          borderRadius: 100,
          background: "rgba(46,204,138,.1)",
          border: "1px solid rgba(46,204,138,.25)",
          fontFamily: F.sans,
          fontSize: 10,
          fontWeight: 700,
          color: C.green
        }}><Step1Icon name="link" size={11} color={C.green} /> Smart Pairing -{disc}%</span>}
            {selDays.length > 0 && <span style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 5,
          padding: "4px 10px",
          borderRadius: 100,
          background: "rgba(255,255,255,.05)",
          border: "1px solid rgba(255,255,255,.09)",
          fontFamily: F.sans,
          fontSize: 10,
          color: "rgba(255,255,255,.55)"
        }}><Step1Icon name="calendar" size={11} color="rgba(255,255,255,.55)" /> {selectedDatesLabel}</span>}
          </div>}
      </div>

      <div className="vp-step4-columns" style={{
      display: "grid",
      gridTemplateColumns: isMobile ? "minmax(0,1fr)" : "minmax(0,1fr) 290px",
      minWidth: 0,
      gap: 16,
      paddingBottom: isMobile ? 96 : 0
    }}>
        <div style={{
        display: "flex",
        flexDirection: "column",
        gap: 16
      }}>
          <div style={{
          ...box(),
          padding: "18px"
        }}>
            {secHead("1", "Tipo campagna", "Servizio, volantino, quantità, piano", sectionAccent)}
            <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit,minmax(155px,1fr))",
            gap: 8
          }}>
              {nonEmpty([{
              icon: cfg.icon,
              l: "Servizio",
              v: tLabel,
              c: col
            }, svcType === "d2d" && {
              icon: "",
              l: "Variante",
              v: data.distributionVariant || data.residentialType || data.coverageType || "Copertura residenziale",
              c: "#6366F1"
            }, {
              icon: "",
              l: "Zona/Comune",
              v: mainAreaLabel || "-",
              c: C.white
            }, {
              icon: "",
              l: isHandToHandQuote ? "materiale" : "quantità",
              v: flyerQty.toLocaleString("it-IT", {
                useGrouping: true
              }) + " pz.",
              c: C.white
            }, {
              icon: "",
              l: "Formato",
              v: (data.flyerFormat || data.format || "-").toUpperCase(),
              c: C.green
            }, {
              icon: "",
              l: isHandToHandQuote ? "Stato materiale" : "Materiale",
              v: alreadyPrinted ? "già stampato" : "Da produrre",
              c: alreadyPrinted ? C.green : C.blue
            }, !alreadyPrinted && {
              icon: "",
              l: "Grammatura",
              v: flyW,
              c: C.green
            }, {
              icon: "",
              l: "Grafica",
              v: data.graphicsReady === true || data.designReady === true ? "File già disponibile" : data.needGraphic || productionServices.includes("grafica") ? "File da preparare" : null,
              c: C.purple
            }, {
              icon: "printer",
              l: "Stampa",
              v: data.printing?.enabled ? "Richiesta" : "Non richiesta",
              c: data.printing?.enabled ? C.green : C.white
            }, data.printing?.enabled && data.printing?.format && {
              icon: "",
              l: "Formato stampa",
              v: data.printing.format,
              c: C.white
            }, data.printing?.enabled && data.printing?.orientation && {
              icon: "",
              l: "Orientamento",
              v: data.printing.orientation === "orizzontale" ? "Orizzontale" : "Verticale",
              c: C.white
            }, data.printing?.enabled && data.printing?.paperType && {
              icon: "",
              l: "Tipo carta",
              v: {
                patinata_lucida: "Patinata lucida",
                patinata_opaca: "Patinata opaca",
                uso_mano: "Uso mano"
              }[data.printing.paperType] || data.printing.paperType,
              c: C.white
            }, data.printing?.enabled && data.printing?.grammage && {
              icon: "",
              l: "Grammatura stampa",
              v: `${String(data.printing.grammage).replace(/[^\d]/g, "")} g/m²`,
              c: C.white
            }, data.printing?.enabled && data.printing?.sides && {
              icon: "",
              l: "Lati",
              v: { fronte: "Solo fronte", fronte_retro_eq: "Fronte/retro uguali", fronte_retro: "Fronte/retro differenti" }[data.printing.sides] || "Fronte/retro differenti",
              c: C.white
            }, data.printing?.enabled && data.printing?.color && {
              icon: "",
              l: "Colore",
              v: data.printing.color === "bianco_nero" ? "Bianco/nero" : "Colori",
              c: C.white
            }, data.printing?.enabled && data.printing?.folding && {
              icon: "",
              l: "Piega",
              v: {
                nessuna: "Nessuna",
                meta: "A metà",
                tre: "A tre"
              }[data.printing.folding] || data.printing.folding,
              c: C.white
            }, data.printing?.enabled && data.printing?.artworkStatus && {
              icon: "",
              l: "File grafico",
              v: data.printing.artworkStatus === "da_creare" ? "Da creare" : "Già disponibile",
              c: C.white
            }, data.printing?.enabled && data.printing?.artworkStatus === "da_creare" && {
              icon: "",
              l: "Servizio grafico",
              v: "Da quotare",
              c: C.orange
            }, data.printing?.enabled && {
              icon: "",
              l: "Prezzo stampa",
              v: printPriceKnown ? `~${printQuote.customerPrice.toLocaleString("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}€ (indicativo)` : "Da verificare",
              c: C.orange
            }, data.printing?.enabled && {
              icon: "",
              l: "Stato stampa",
              v: printPriceKnown ? "Da confermare con tipografia" : "Configurazione da verificare con VolantiniPro",
              c: C.orange
            }, isH2H && {
              icon: "",
              l: "Promoter",
              v: data.promoterCount || 1,
              c: C.blue
            }, isH2H && {
              icon: "",
              l: "Punti operativi",
              // Lo Step 1 definisce il solo punto centrale del raggio;
              // i punti effettivamente presidiati sono i POI assegnati nello Step 2.
              v: Array.isArray(data.selectedOperationalPois) ? data.selectedOperationalPois.length : data.operationalPoints?.length ?? "Da selezionare",
              c: C.blue
            }, isH2H && {
              icon: "",
              l: "Volantini stimati per turno",
              v: h2hQuoteDetail ? `circa ${formatFlyersRange(h2hQuoteDetail.flyersRange)}` : `${Number(data.h2hEstimatedCapacity || kpis.estimatedCapacity || 0).toLocaleString("it-IT")} pz.`,
              c: C.green
            }, isB2B && {
              icon: "",
              l: "Consegna",
              v: BUSINESS_DELIVERY_METHODS.find(o => o.value === (data.businessDeliveryMethod || data.deliveryType))?.label || "-",
              c: C.purple
            }, {
              icon: "",
              l: "Piano",
              v: subL,
              c: subDiscPct > 0 ? "#6366F1" : C.white
            }, data.subscription && data.subscription !== "single" && {
              icon: "",
              l: "Campagne/mese",
              v: data.campaignsPerMonth || 1,
              c: "#6366F1"
            }, data.subscription && data.subscription !== "single" && {
              icon: "",
              l: "Durata",
              v: subL,
              c: "#6366F1"
            }, data.subscription && data.subscription !== "single" && {
              icon: "",
              l: "quantità/campagna",
              v: flyerQty.toLocaleString("it-IT", {
                useGrouping: true
              }) + " pz.",
              c: C.white
            }, data.subscription && data.subscription !== "single" && {
              icon: "",
              l: "Area piano",
              v: data.recurringAreaMode || "Area fissa",
              c: C.white
            }, data.subscription && data.subscription !== "single" && {
              icon: "",
              l: "Calendario",
              v: data.recurringCalendarMode || "Flessibile",
              c: C.white
            }]).map(({
              icon,
              l,
              v,
              c
            }) => <div key={l} style={{
              padding: "10px 11px",
              background: "rgba(255,255,255,.04)",
              borderRadius: 10,
              border: "1px solid rgba(255,255,255,.055)"
            }}>
                  <div style={{
                display: "flex",
                gap: 5,
                alignItems: "center",
                marginBottom: 4
              }}>
                    <Step1Icon name={icon} size={11} color={c} />
                    <span style={{
                  fontFamily: F.sans,
                  fontSize: 8,
                  color: "rgba(255,255,255,.3)",
                  textTransform: "uppercase"
                }}>{l}</span>
                  </div>
                  <div style={{
                fontFamily: F.sans,
                fontSize: 12,
                fontWeight: 600,
                color: c
              }}>{v}</div>
                </div>)}
            </div>
          </div>

          <div style={{
          ...box(),
          padding: "18px"
        }}>
            {secHead("2", "Famiglie e copertura", "Quante persone raggiungerai con questa campagna", sectionAccent)}
            {isMultiZoneQuote && <Step4MultiZoneSummary summary={multiZoneSummary} posPricing={multiZonePosPricing} campaignTotal={total} campaignQuantity={flyerQty} onOwnerChange={(key, id) => setData(prev => ({
              ...prev,
              multiPvManualOwners: { ...(prev.multiPvManualOwners || {}), [key]: id || undefined },
            }))} />}
            {isQuick ? <div style={{
            padding: "14px",
            borderRadius: 10,
            background: "rgba(255,255,255,.025)",
            border: "1px solid rgba(255,255,255,.06)",
            fontFamily: F.sans,
            fontSize: 12,
            color: "rgba(255,255,255,.42)",
            lineHeight: 1.55
          }}>
                Preventivo rapido: il dettaglio completo sarà disponibile dopo l'analisi zona completa.
              </div> : <div style={{
            display: "flex",
            flexDirection: "column",
            gap: 14
          }}>

                {/* ── KPI essenziali ── */}
                <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(2,1fr)",
              gap: 10
            }}>
                  {svcType === "d2d" && [{
                icon: "home",
                l: "Famiglie stimate nell'area",
                sub: familiesSourceLabel,
                v: formatNumber(estimatedFamiliesForSummary, "—"),
                c: C.green
              }, ...(populationForPdf != null ? [{
                icon: "family",
                l: "Persone stimate",
                sub: personsSourceLabel,
                v: formatNumber(populationForPdf),
                c: C.white
              }] : []), {
                icon: "pin",
                l: "Comuni coinvolti",
                sub: summaryMunicipalityNames.slice(0, 2).join(", ") + (summaryMunicipalityNames.length > 2 ? ` +${summaryMunicipalityNames.length - 2}` : ""),
                v: `${summaryMunicipalityCount ?? "—"}`,
                c: col
              }, {
                icon: "chart",
                l: "Copertura dell'area",
                sub: pctToFraction(coverageForSummary) || `${flyerQty.toLocaleString("it-IT", {
                  useGrouping: true
                })} volantini`,
                v: coverageForSummary == null ? "—" : `${coverageForSummary}%`,
                c: C.green
              }].map(({
                icon,
                l,
                sub,
                v,
                c
              }) => <div key={l} className="s4-kpi-card" style={{
                padding: "16px 14px",
                background: "rgba(255,255,255,.04)",
                borderRadius: 12,
                border: "1px solid rgba(255,255,255,.07)",
                transition: "background .18s, border-color .18s",
                cursor: "default"
              }}>
                      <div style={{
                  marginBottom: 9
                }}><Step1Icon name={icon} size={22} color={c} /></div>
                      <div style={{
                  fontFamily: F.serif,
                  fontSize: 24,
                  color: c,
                  letterSpacing: "-.5px",
                  marginBottom: 3
                }}>{v || "—"}</div>
                      <div style={{
                  fontFamily: F.sans,
                  fontSize: 11,
                  fontWeight: 700,
                  color: "rgba(255,255,255,.75)",
                  marginBottom: 3
                }}>{l}</div>
                      <div style={{
                  fontFamily: F.sans,
                  fontSize: 10,
                  color: "rgba(255,255,255,.32)",
                  lineHeight: 1.4
                }}>{sub}</div>
                    </div>)}
                  {svcType === "h2h" && [{
                icon: "",
                l: "POI rilevanti",
                v: formatNumber(kpis.poi),
                c: C.blue
              }, {
                icon: "",
                l: "Hotspot",
                v: formatNumber(kpis.operationalZones || kpis.hotspotCount),
                c: C.purple
              }, {
                icon: "",
                l: "Waypoint GPS",
                v: formatNumber(kpis.gpsWaypoints || plannedGpsPoints.length),
                c: col
              }, {
                icon: "",
                l: isHandToHandQuote ? "Materiale assegnato" : "Quantità assegnata",
                v: flyerQty.toLocaleString("it-IT", {
                  useGrouping: true
                }) + " pz.",
                c: C.white
              }].map(({
                icon,
                l,
                v,
                c
              }) => <div key={l} style={{
                padding: "14px 13px",
                background: "rgba(255,255,255,.04)",
                borderRadius: 12,
                border: "1px solid rgba(255,255,255,.07)"
              }}>
                      <div style={{
                  fontFamily: F.sans,
                  fontSize: 9,
                  color: "rgba(255,255,255,.36)",
                  textTransform: "uppercase",
                  letterSpacing: ".06em",
                  marginBottom: 5
                }}>{icon} {l}</div>
                      <div style={{
                  fontFamily: F.serif,
                  fontSize: 22,
                  color: c,
                  letterSpacing: "-.5px"
                }}>{v || "—"}</div>
                    </div>)}
                  {isB2B && [{
                icon: "",
                l: "Attività rilevate",
                v: formatNumber(kpis.businesses),
                c: C.purple
              }, {
                icon: "",
                l: "Cluster commerciali",
                v: formatNumber(kpis.clusters),
                c: col
              }, {
                icon: "",
                l: "Attività target",
                v: formatNumber(kpis.targetBusinesses),
                c: C.green
              }, {
                icon: "",
                l: isHandToHandQuote ? "Materiale assegnato" : "Quantità assegnata",
                v: flyerQty.toLocaleString("it-IT", {
                  useGrouping: true
                }) + " pz.",
                c: C.white
              }].map(({
                icon,
                l,
                v,
                c
              }) => <div key={l} style={{
                padding: "14px 13px",
                background: "rgba(255,255,255,.04)",
                borderRadius: 12,
                border: "1px solid rgba(255,255,255,.07)"
              }}>
                      <div style={{
                  fontFamily: F.sans,
                  fontSize: 9,
                  color: "rgba(255,255,255,.36)",
                  textTransform: "uppercase",
                  letterSpacing: ".06em",
                  marginBottom: 5
                }}>{icon} {l}</div>
                      <div style={{
                  fontFamily: F.serif,
                  fontSize: 22,
                  color: c,
                  letterSpacing: "-.5px"
                }}>{v || "—"}</div>
                    </div>)}
                </div>

                {/* ── Zona e comuni ── */}
                {selectedZoneNames.length > 0 && <div style={{
              padding: "14px 16px",
              borderRadius: 12,
              background: "rgba(255,255,255,.035)",
              border: "1px solid rgba(255,255,255,.08)",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start"
            }}>
                    <div style={{
                display: "flex",
                gap: 10,
                alignItems: "center"
              }}>
                      <Step1Icon name="pin" size={18} color={C.white} />
                      <div>
                        <div style={{
                    fontFamily: F.sans,
                    fontSize: 13,
                    fontWeight: 700,
                    color: C.white
                  }}>
                          {selectedZoneNames.length === 1 ? selectedZoneNames[0] : isMultiZoneQuote ? `${selectedZoneNames.length} punti vendita · ${mainAreaLabel}` : `${selectedZoneNames[0]} · ${selectedZoneNames.length} aree`}
                        </div>
                        <div style={{
                    fontFamily: F.sans,
                    fontSize: 11,
                    color: "rgba(255,255,255,.5)"
                  }}>
                          {selectedZoneNames.length === 1 ? "Area principale selezionata" : "Riepilogo aree di distribuzione"}
                        </div>
                      </div>
                    </div>
                    {selectedZoneNames.length > 1 && <button type="button" onClick={() => setShowStep4Zones(!showStep4Zones)} style={{
                background: "none",
                border: "none",
                color: "#E8571A",
                fontSize: 11,
                fontWeight: 700,
                cursor: "pointer",
                padding: "4px 8px"
              }}>
                        {showStep4Zones ? "▲ Nascondi elenco" : "• Visualizza elenco"}
                      </button>}
                  </div>}
                {showStep4Zones && selectedZoneNames.length > 1 && <motion.div initial={{
              opacity: 0,
              height: 0
            }} animate={{
              opacity: 1,
              height: "auto"
            }} transition={{
              duration: 0.2
            }} style={{
              padding: "12px 16px",
              background: "rgba(0,0,0,0.3)",
              borderRadius: 10,
              border: "1px solid rgba(255,255,255,0.06)",
              fontSize: 12,
              color: "#CBD5E1",
              maxHeight: 150,
              overflowY: "auto",
              lineHeight: 1.6
            }}>
                    {selectedZoneNames.join(" · ")}
                  </motion.div>}

                {/* ── Stato quantità ── */}
                {svcType === "d2d" && requiredQty > 0 && (quantityIsSufficient ? <div style={{
              padding: "14px 16px",
              borderRadius: 12,
              background: "rgba(46,204,138,.08)",
              border: "1px solid rgba(46,204,138,.25)",
              display: "flex",
              gap: 12,
              alignItems: "center"
            }}>
                      <span style={{
                color: C.green,
                fontWeight: 900,
                fontSize: 22
              }}>✓</span>
                      <div>
                        <div style={{
                  fontFamily: F.sans,
                  fontSize: 13,
                  fontWeight: 800,
                  color: C.green,
                  marginBottom: 2
                }}>Copertura completa</div>
                        <div style={{
                  fontFamily: F.sans,
                  fontSize: 12,
                  color: "rgba(255,255,255,.65)",
                  lineHeight: 1.45
                }}>
                          Avanzano {remainingQty.toLocaleString("it-IT", {
                    useGrouping: true
                  })} volantini come scorta operativa per eventuali reintegri o punti ad alta densità.
                        </div>
                      </div>
                    </div> : <div style={{
              padding: "20px",
              borderRadius: 16,
              background: "linear-gradient(135deg, rgba(232,87,26,0.12) 0%, rgba(180,60,10,0.04) 100%)",
              border: "2px solid #E8571A",
              boxShadow: "0 8px 24px rgba(232,87,26,0.2)"
            }}>
                      <div style={{
                display: "flex",
                gap: 12,
                alignItems: "flex-start",
                marginBottom: 16
              }}>
                        <Step1Icon name="chart" size={26} color={C.white} style={{
                  flexShrink: 0
                }} />
                        <div>
                          <div style={{
                    fontFamily: F.sans,
                    fontSize: 15,
                    fontWeight: 900,
                    color: C.white,
                    marginBottom: 6,
                    textTransform: "uppercase",
                    letterSpacing: ".04em"
                  }}>Copertura parziale stimata al {fallbackCoverageText}</div>
                          <div style={{
                    fontFamily: F.sans,
                    fontSize: 13,
                    color: "rgba(255,255,255,.8)",
                    lineHeight: 1.6
                  }}>
                            Con la quantità attuale raggiungerai circa il <strong style={{
                      color: C.white
                    }}>{fallbackCoverageText}</strong> delle famiglie nella zona selezionata.<br />
                            <div style={{
                      marginTop: 8,
                      padding: "8px 12px",
                      background: "rgba(232,87,26,0.2)",
                      borderRadius: 8,
                      borderLeft: "3px solid #E8571A",
                      fontSize: 14,
                      fontWeight: 800,
                      color: "#FFA17A"
                    }}>
                              Servono ancora {missingQty.toLocaleString("it-IT", {
                        useGrouping: true
                      })} volantini per coprire l'intera area.
                            </div>
                          </div>
                        </div>
                      </div>
                      {isMultiZoneQuote ? <div style={{
                fontFamily: F.sans,
                fontSize: 12,
                color: "rgba(255,255,255,.75)",
                lineHeight: 1.5
              }}>
                          Campagna con più zone: per aumentare la quantità modifica le singole zone nello Step 2.
                        </div> : <div style={{
                display: "grid",
                gridTemplateColumns: isMobile ? "1fr" : "1.5fr 1fr",
                gap: 12
              }}>
                        <button onClick={() => {
                  // Porta la quantita' alla copertura completa (fabbisogno
                  // reale risolto in requiredQty). Prima questo bottone
                  // faceva solo onHome("step1") — nessun effetto su
                  // quantita'/prezzo/copertura. Scrive sui campi che Step1 e
                  // resolveQuoteQuantity leggono davvero (qty + flyerQuantity),
                  // cosi' pricing/KPI/copertura si ricalcolano e la sync con
                  // Step1 resta coerente. Mai un decremento.
                  const target = Math.max(Number(flyerQty) || 0, Math.round(Number(requiredQty) || 0));
                  // Con un PV canonico la quantita' appartiene a campaignZones[0]:
                  // si aggiorna anche lui, altrimenti il preventivo non cambierebbe.
                  if (target > 0) setData(d => ({
                    ...d,
                    qty: target,
                    flyerQuantity: target,
                    ...(singlePointOfSale && Array.isArray(d.campaignZones) ? {
                      campaignZones: d.campaignZones.map(z => z.id === singlePointOfSale.id ? { ...z, finalFlyers: target, assigned_flyers: target } : z)
                    } : {})
                  }));
                }} style={{
                  padding: "14px 18px",
                  borderRadius: 10,
                  border: "none",
                  background: "linear-gradient(135deg, #E8571A 0%, #D0450B 100%)",
                  color: C.white,
                  fontFamily: F.sans,
                  fontSize: 13,
                  fontWeight: 800,
                  cursor: "pointer",
                  boxShadow: "0 4px 15px rgba(232,87,26,0.4)",
                  transition: "all .2s"
                }}>
                          ↑ Aumenta quantità (Consigliato)
                        </button>
                        <button style={{
                  padding: "14px 14px",
                  borderRadius: 10,
                  border: "1px solid rgba(255,255,255,.18)",
                  background: "rgba(255,255,255,.04)",
                  color: "rgba(255,255,255,.75)",
                  fontFamily: F.sans,
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: "pointer"
                }}>
                          ✓ Mantieni copertura al {fallbackCoverageText}
                        </button>
                      </div>}
                    </div>)}


              {/* ── AI Advisory Card ── */}
              {!isQuick && (() => {
              const cov = kpis.coverage ?? avgCov;
              const flyersFor40 = requiredQty > 0 && cov < 40 ? Math.max(0, Math.round(requiredQty * 0.4) - flyerQty) : 0;
              const rating = quantityIsSufficient && cov >= 70 ? "★★★★★ Ottima" : quantityIsSufficient || cov >= 40 ? "★★★★☆ Buona" : "★★★☆☆ Base";
              const ratingCol = quantityIsSufficient && cov >= 70 ? C.green : quantityIsSufficient || cov >= 40 ? "#F59E0B" : col;
              const tips = [quantityIsSufficient == null ? "Copertura non disponibile: completa l'analisi territoriale nello Step 2." : quantityIsSufficient ? `Configurazione coerente: la quantità copre l'intera area selezionata.` : `Copertura parziale: ${missingQty.toLocaleString("it-IT", {
                useGrouping: true
              })} volantini aggiuntivi porterebbero alla copertura completa.`, isHandToHandQuote ? "Hand to Hand: tariffa oraria per operatore, lo Smart Pairing non si applica." : disc > 0 ? `Smart Pairing attivo: stai risparmiando il ${disc}% grazie a campagne compatibili in zona.` : selDays.length > 0 ? "Smart Pairing non disponibile per questo periodo — la data scelta non ha campagne compatibili." : "Smart Pairing: nessuna campagna compatibile al momento nella tua zona.", flyersFor40 > 0 ? `Per superare il 40% di copertura servono circa ${flyersFor40.toLocaleString("it-IT", {
                useGrouping: true
              })} volantini aggiuntivi.` : cov >= 40 ? "Copertura iniziale buona per misurare l'efficacia della campagna nel territorio." : "Copertura base: ideale per un primo test dell'area prima di scalare."];
              return <motion.div initial={{
                opacity: 0,
                y: 10
              }} animate={{
                opacity: 1,
                y: 0
              }} transition={{
                duration: 0.2
              }} style={{
                padding: "18px",
                borderRadius: 14,
                background: "linear-gradient(135deg, rgba(46,204,138,0.07) 0%, rgba(99,102,241,0.04) 100%)",
                border: "1px solid rgba(46,204,138,0.2)",
                marginTop: 4
              }}>
                    <div style={{
                  display: "flex",
                  gap: 10,
                  alignItems: "center",
                  marginBottom: 14
                }}>
                      <Step1Icon name="robot" size={20} color={C.white} />
                      <div style={{
                    fontFamily: F.serif,
                    fontSize: 17,
                    color: C.white,
                    letterSpacing: "-.2px"
                  }}>Consiglio VolantiniPro AI</div>
                    </div>
                    <div style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                  marginBottom: 14
                }}>
                      {tips.map((tip, i) => <div key={i} style={{
                    display: "flex",
                    gap: 9,
                    alignItems: "flex-start"
                  }}>
                          <span style={{
                      color: C.green,
                      fontSize: 12,
                      lineHeight: "18px",
                      flexShrink: 0
                    }}>✓</span>
                          <span style={{
                      fontFamily: F.sans,
                      fontSize: 13,
                      color: "rgba(255,255,255,.72)",
                      lineHeight: 1.55
                    }}>{tip}</span>
                        </div>)}
                    </div>
                    <div style={{
                  paddingTop: 12,
                  borderTop: "1px solid rgba(255,255,255,.07)",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center"
                }}>
                      <span style={{
                    fontFamily: F.sans,
                    fontSize: 10,
                    fontWeight: 700,
                    color: "rgba(255,255,255,.38)",
                    textTransform: "uppercase",
                    letterSpacing: ".07em"
                  }}>Livello configurazione</span>
                      <span style={{
                    fontFamily: F.sans,
                    fontSize: 13,
                    fontWeight: 800,
                    color: ratingCol
                  }}>{rating}</span>
                    </div>
                  </motion.div>;
            })()}

              </div>}
          </div>

          <Step4ExtrasPanel
            box={box}
            secHead={secHead}
            isQuick={isQuick}
            sectionAccent={sectionAccent}
            selectedExtras={selectedExtras}
            optionalExtras={optionalExtras}
            isMobile={isMobile}
            svcCommercial={svcCommercial}
            eur={eur}
            urgencySurchargePctLabel={urgencySurchargePctLabel}
            removeOptionalExtra={removeOptionalExtra}
            addOptionalExtra={addOptionalExtra}
            isOptionalExtraSelected={isOptionalExtraSelected}
            selectedExtraIds={selectedExtraIds}
          />

          <Step4PlanningPanel
            quoteStatus={quoteStatus}
            box={box}
            secHead={secHead}
            isQuick={isQuick}
            sectionAccent={sectionAccent}
            data={data}
            isMobile={isMobile}
            nonEmpty={nonEmpty}
            selDays={selDays}
            selectedDatesLabel={selectedDatesLabel}
            preferredPeriodLabel={preferredPeriodLabel}
            urgencySurchargePctLabel={urgencySurchargePctLabel}
            sent={sent}
            disc={disc}
            col={col}
            pairsData={pairsData}
          />

          <Step4TechnicalAnalysisPanel
            box={box}
            isQuick={isQuick}
            showTechPanel={showTechPanel}
            setShowTechPanel={setShowTechPanel}
            isMobile={isMobile}
            estimatedFamiliesForSummary={estimatedFamiliesForSummary}
            familiesSourceLabel={familiesSourceLabel}
            familiesDisplay={familiesDisplay}
            coverageForSummary={coverageForSummary}
            selectedZoneNames={selectedZoneNames}
            col={col}
            nonEmpty={nonEmpty}
            serviceSummaryConfig={serviceSummaryConfig}
            fieldCard={fieldCard}
            step4TerritoryPluralLabel={step4TerritoryPluralLabel}
            breakdownRows={breakdownRows}
            isComuneMode={isComuneMode}
            svcType={svcType}
            step4Omi={step4Omi}
            formatNumber={formatNumber}
            cleanSource={cleanSource}
            operationalSummary={operationalSummary}
            techSections={techSections}
            toggleTech={toggleTech}
            handleDownloadPdf={handleDownloadPdf}
            pdfBusy={pdfBusy}
          />
      </div>

      {/* ── SIDEBAR ── */}
        <div>
          <div style={{
          ...box(),
          padding: "18px",
          position: isMobile ? "static" : "sticky",
          top: 90,
          display: "flex",
          flexDirection: "column",
          gap: 0
        }}>

            {/* Status pill */}
            <div style={{
            marginBottom: 14,
            display: "flex",
            gap: 6,
            flexWrap: "wrap"
          }}>
              <div style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
              padding: "4px 10px",
              borderRadius: 100,
              background: sent ? "rgba(46,204,138,.15)" : "rgba(255,255,255,.07)",
              border: `1px solid ${sent ? "rgba(46,204,138,.35)" : "rgba(255,255,255,.12)"}`,
              fontFamily: F.sans,
              fontSize: 10,
              fontWeight: 700,
              color: sent ? C.green : "rgba(255,255,255,.52)"
            }}>
                {sent ? quoteStatus.badge : <><Step1Icon name="hourglass" size={11} color="rgba(255,255,255,.52)" /> {quoteStatus.label} · da confermare</>}
              </div>
              {isQuick && <div style={{
              padding: "4px 10px",
              borderRadius: 100,
              background: "rgba(251,191,36,.1)",
              border: "1px solid rgba(251,191,36,.28)",
              fontFamily: F.sans,
              fontSize: 10,
              fontWeight: 700,
              color: C.yellow
            }}>Stima rapida</div>}
            </div>

            {/* Campagna details */}
            <div style={{
            display: "flex",
            flexDirection: "column",
            gap: 6,
            marginBottom: 14,
            padding: "12px",
            borderRadius: 11,
            background: "rgba(255,255,255,.03)",
            border: "1px solid rgba(255,255,255,.07)"
          }}>
              {[{
              l: "Zona",
              v: mainAreaLabel || "—"
            }, {
              l: isHandToHandQuote ? "Materiale" : "Quantità",
              v: flyerQty.toLocaleString("it-IT", {
                useGrouping: true
              }) + " pz."
            }, {
              l: "Formato",
              v: (data.flyerFormat || "-").toUpperCase()
            }, {
              l: "Piano",
              v: subL
            }, selDays.length > 0 && {
              l: "Periodo",
              v: selectedDatesLabel
            }].filter(Boolean).map(({
              l,
              v
            }) => <div key={l} style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "baseline",
              gap: 6
            }}>
                  <span style={{
                fontFamily: F.sans,
                fontSize: 11,
                color: "rgba(255,255,255,.38)",
                flexShrink: 0
              }}>{l}</span>
                  <span style={{
                fontFamily: F.sans,
                fontSize: 11,
                fontWeight: 600,
                color: C.white,
                textAlign: "right"
              }}>{v}</span>
                </div>)}
              {/* Servizi selezionati */}
              {selectedExtras.length > 0 && <div>
                  <div style={{
                fontFamily: F.sans,
                fontSize: 11,
                color: "rgba(255,255,255,.38)",
                marginBottom: 5
              }}>Servizi</div>
                  <div style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 4
              }}>
                    {selectedExtras.map(e => <span key={e.id} style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  padding: "2px 7px",
                  borderRadius: 5,
                  background: "rgba(255,255,255,.06)",
                  fontFamily: F.sans,
                  fontSize: 9,
                  fontWeight: 600,
                  color: "rgba(255,255,255,.65)"
                }}>{e.icon && <Step1Icon name={e.icon} size={9} color="rgba(255,255,255,.65)" />} {e.label}</span>)}
                  </div>
                </div>}
            </div>

            <Step4PricingSummaryPanel
              tLabel={tLabel}
              baseCost={baseCost}
              h2hDetail={h2hQuoteDetail}
              serviceExtras={serviceExtras}
              disc={disc}
              smartPairingDiscount={smartPairingDiscount}
              data={data}
              urgencySurchargePctLabel={urgencySurchargePctLabel}
              urgSurch={urgSurch}
              subDiscPct={subDiscPct}
              planDiscountAmount={planDiscountAmount}
              isQuick={isQuick}
              total={total}
              flyerQty={flyerQty}
              svcType={svcType}
              kpis={kpis}
              totF={totF}
              isMultiZoneQuote={isMultiZoneQuote}
              printingExtra={printingExtra}
              printingEstimatedPrice={printingEstimatedPrice}
              printPriceKnown={printPriceKnown}
              printingSelected={printingSelected}
              printingLinePrice={printingLinePrice}
              artworkRequired={artworkRequired}
              artworkSelected={artworkSelected}
              graphicLinePrice={graphicLinePrice}
              graphicServicePrice={GRAPHIC_SERVICE_PRICE}
              grandTotal={grandTotal}
              vatSummary={multiPvVatSummary}
              eur={eur}
            />

            {!sent && (() => {
              const feasibilityTerritory = buildCampaignTerritoryContext(data);
              const feasibilitySvc = formatServiceLabel(svcType);
              return (
                <Step4FeasibilityCard
                  context={{
                    referenceId: data.campaignId || null,
                    municipalities: feasibilityTerritory.municipalities,
                    quantity: flyerQty,
                    service: svcType,
                    serviceLabel: feasibilitySvc,
                    total: grandTotal,
                    areas: feasibilityTerritory.areas,
                    operationalCity: feasibilityTerritory.operationalCity,
                    campaignAreas: feasibilityTerritory.campaignAreas,
                    startDate: data.startDate || null,
                    areaMode: feasibilityTerritory.areaMode,
                    radiusKm: feasibilityTerritory.radiusKm,
                    addressLabel: feasibilityTerritory.addressLabel,
                    nilName: feasibilityTerritory.nilName,
                    zonesCount: feasibilityTerritory.zonesCount,
                  }}
                />
              );
            })()}

            <Step4CampaignActionsPanel
              quoteStatus={quoteStatus}
              sent={sent}
              savedCampaign={savedCampaign}
              onHome={onHome}
              onNav={onNav}
              returnFromLogin={returnFromLogin}
              setReturnFromLogin={setReturnFromLogin}
              showLoginRequired={showLoginRequired}
              handleLoginRequiredNavigation={handleLoginRequiredNavigation}
              campaignSaveError={campaignSaveError}
              isQuick={isQuick}
              handleDownloadPdf={handleDownloadPdf}
              pdfBusy={pdfBusy}
              col={col}
              quotePdfData={quotePdfData}
              canConfirm={canConfirm}
              savingCampaign={savingCampaign}
              handleConfirmCampaign={handleConfirmCampaign}
              confirmSyncStatus={confirmSyncStatus}
              saveSlowNotice={saveSlowNotice}
              clientForm={clientForm}
              setClientForm={setClientForm}
              confirmProblem={confirmProblem}
              pdfError={pdfError}
              onBack={onBack}
              data={data}
              handleOpenSavedCampaign={handleOpenSavedCampaign}
              onSendQuoteRequest={handleSendQuoteRequest}
            />
          </div>
        </div>
      </div>
      {isMobile && <div style={{
      position: "fixed",
      left: 0,
      right: 0,
      bottom: 0,
      zIndex: 220,
      // Priorità 5: safe-area-inset-bottom evita che l'indicatore home di
      // iOS/i telefoni senza tasti fisici copra la barra totale/Conferma —
      // il padding-bottom del contenuto sopra (140px, riga ~1313) resta
      // invariato, sufficiente come margine statico indipendentemente
      // dalla safe area.
      padding: "10px 14px calc(10px + env(safe-area-inset-bottom))",
      background: "rgba(10,18,34,.96)",
      borderTop: "1px solid rgba(255,255,255,.1)",
      backdropFilter: "blur(14px)",
      boxShadow: "0 -12px 30px rgba(0,0,0,.28)"
    }}>
          <div style={{
        maxWidth: 560,
        margin: "0 auto",
        display: "grid",
        gridTemplateColumns: "1fr auto",
        gap: 10,
        alignItems: "center"
      }}>
            <div>
              <div style={{
            fontFamily: F.sans,
            fontSize: 10,
            color: "rgba(255,255,255,.42)",
            textTransform: "uppercase",
            letterSpacing: ".08em"
          }}>{isQuick ? "Prezzo indicativo" : "Totale stimato"}</div>
              <div style={{
            fontFamily: F.serif,
            fontSize: 22,
            color: col,
            letterSpacing: "-.4px"
          }}>{eur(grandTotal)}</div>
            </div>
            {isQuick ? <button className="btn" onClick={() => onHome("step1")} style={{
          minHeight: 48,
          padding: "0 16px",
          borderRadius: 10,
          border: "none",
          background: col,
          color: C.white,
          fontFamily: F.sans,
          fontSize: 13,
          fontWeight: 800,
          cursor: "pointer"
        }}>Completa</button> : <button className="btn" disabled={!canConfirm} onClick={handleConfirmCampaign} style={{
          minHeight: 48,
          padding: "0 16px",
          borderRadius: 10,
          border: "none",
          background: !canConfirm ? "rgba(255,255,255,.08)" : sent ? "rgba(46,204,138,.9)" : col,
          color: !canConfirm ? "rgba(255,255,255,.35)" : C.white,
          fontFamily: F.sans,
          fontSize: 13,
          fontWeight: 800,
          cursor: canConfirm ? "pointer" : "not-allowed"
        }}>{sent ? "Confermata" : "Conferma"}</button>}
          </div>
        </div>}
    </div>;
}
