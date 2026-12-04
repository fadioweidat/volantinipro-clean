import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { handToHandBaseCost, handToHandOperatorHours } from "../../../lib/pricing/handToHandPricing.js";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { C, F, x, w, j, T, z, R } from "../../../lib/constants.js";
import { useIsMobile } from "../../../hooks/useIsMobile.js";
import TerritorialReport from "../../TerritorialReport.jsx";
import { buildTerritorialAiSnapshot } from "../../../lib/step2/buildTerritorialAiSnapshot.mjs";
import { familiesShare, familiesShareOfTotal, familiesWeightedCoverage } from "../../../lib/step2/familiesCoverage.js";
import { buildQuoteAssistantStep2Context } from "../../../ai/context/buildQuoteAssistantContext.js";
import { ACTIVITY_TARGET_LABELS } from "../../../lib/step2/activityTargets.js";
import { reverseGeocodeComune } from "../../../lib/step2/reverseComune.js";
import { ADDRESS_INTENT_RE, detectSearchIntent, extractOfficialNilCode, getMunicipalityDedupKey, getVerifiedBusinessMetrics, getZoneVerdict, isAddressLikePlaceType, isGeocoderResultInMilanoComune, isNilLikePlaceType, logAddressVsMunicipalityDebug, looksLikeAddressResult, matchesRequestedCivic, normalizeCoverageDecision, normalizeMunicipalityName, normalizeTerritoryName, requestedCivicNumber, buildExplicitNominatimParams, hasExplicitCivicComponents } from "../../../lib/step2/addressIntent.js";
import { apiToZones, canonicalZoneId, capToZone, getZoneCoords, haversineKm, pickRealComuneGeometry, resolveMultiComuneAnalysisRadius } from "../../../lib/step2/zoneGeoHelpers.js";
import { resolveZoneAutoSelection } from "../../../lib/step2/zoneSelection.js";
import { rankNilSearchResults } from "../../../lib/step2/milanoNilView.js";
import { MilanoNilSearch } from "./step2/MilanoNilSearch.jsx";
import { MilanoCoverageModeChooser } from "./step2/MilanoCoverageModeChooser.jsx";
import { OutsideMilanoCoverageModeChooser, deriveOutsideMilanoMode, isOutsideMilanoGuidedView } from "./step2/OutsideMilanoCoverageModeChooser.jsx";
import { buildCampaignMapOverlays } from "../../../lib/step2/campaignMapOverlays.js";
import { resolveTerritoryPoiScope } from "../../../lib/step2/territoryPoiScope.js";
import { resolvePoiQueryRadiusKm } from "../../../lib/step2/poiQueryRadius.js";
import { MilanoTerritorySummary } from "./step2/MilanoTerritorySummary.jsx";
import "./step2/milano-client.css";
import "./step2/step2-zone-details.css";
import { MilanoGuidance } from "./step2/MilanoGuidance.jsx";
import { bizCategoryChart, businessRows, businessZoneScore, getComuneColor, getH2HMetrics, getTargetBizMeta, H2H_HOTSPOT_META, h2hHotspotRows, h2hHotspotStrength, residentialRows, residentialStrength } from "../../../lib/step2/businessZoneHelpers.js";
import { buildOperationalAdvice, D2D_DAILY_CAPACITY, estimateOperationalDays, H2H_FLYERS_PER_PROMOTER_HOUR, resolveAssignedQuantity } from "../../../lib/step2/operationalMetrics.js";
import { buildPromoterAssignments } from "../../../lib/step1/promoterAssignments.js";
import { buildStep2ToStep3Payload, buildStep2TruthModel } from "../../../lib/step2/buildStep2TruthModel.js";
import { buildStep2ViewModel, getCoverageStatus } from "../../../lib/step2/buildStep2ViewModel.js";
import { canContinueHandToHand } from "../../../lib/step2/operationalContinueGate.js";
import { BUSINESS_DELIVERY_METHODS, BUSINESS_RECIPIENTS, businessCategoryLabel, businessOptionLabel, calculateBusinessMaterials, calculateBusinessOperationalPlan, getBusinessCopiesForPoi, resolveVerifiedCompetitorCount } from "../../../lib/business/business-config.js";
import { CAP_LOMBARDIA } from "../../../lib/step2/capLombardia.js";
import { municipalityDensityLombardia } from "../../../lib/step2/municipalityDensityLombardia.generated.js";
import { checkMilanoTerritory } from "../../../lib/step2/milanoTerritoryHelper.js";
import { computeDoorToDoorCoverage, getZoneFullCoverageFlyers } from "../../../lib/doorToDoorCoverage.js";
import { confirmedSourcesOrFallback, defaultLayerState, normalizeDataSourceLabel, sourceIsConfirmed } from "../../../lib/dataSources.js";
import { debugStep2Log, debugStep2Warn, isStep2DebugEnabled } from "../../../lib/step2/debugStep2.js";
import { filterPoisForCampaignTarget } from "../../../lib/step2/poiFiltering.js";
import { formatAreaIT, formatIntegerIT, formatNumber, formatPercentIT, formatRadiusLabel } from "../../../lib/utils/format.js";
import { GEO_DATA } from "../../../lib/geoData.js";
import { geoJsonApproxCentroid, geoJsonContainsPoint } from "../../../lib/geo/pointInPolygon.js";
import { getServiceAccent } from "../../../lib/services/service-config.js";
import { GRANDE_CITTA_ZONE_THRESHOLD, isZonaRilevante } from "../../../lib/services/zone-list-config.js";
import { InteractiveRadiusSlider } from "../../../components/InteractiveRadiusSlider.jsx";
import { kmToPx, MH, MW, s2proj, SCALE_X, SCALE_Y, thColor } from "../../../lib/step2/miniMapProjection.js";
import { kpiLabel } from "../../../lib/services/kpi-definitions.js";
import { LAYERS, SERVICE_META } from "../../../lib/services/serviceMeta.js";
import { normalizeNominatimGeocodeResult, normalizeNominatimH2HBootstrapPoint } from "../../../lib/geocoding/canonicalizeItalianMunicipalityName.js";
import { normalizeLocationResult, rankLocationResults } from "../../../lib/geo/normalizeLocationResult.js";
import { printTerritorialReportPdf } from "../../../lib/pdf/printTerritorialReportPdf.js";
import { PROMOTER_COUNT_OPTIONS, PROMOTER_SHIFT_DURATION_OPTIONS, PROMOTER_TIME_SLOT_OPTIONS } from "../../../lib/step1/step1OptionLists.js";
import { QUOTE_PRICES } from "../../../lib/appConstants.js";
import { S2_RADII } from "../../../lib/step2/s2Constants.js";
import { buildMultiPvTerritoryPlan } from "../../../lib/step2/multiPvTerritoryPlan.js";
import { Step1Icon } from "../../../components/Step1Icon.jsx";
import { Step2Map } from "../../../components/Step2Map.jsx";
import { Step2MapErrorBoundary } from "../../../components/Step2MapErrorBoundary.jsx";
import { supabase } from "../../../lib/supabaseClient.js";
import { truthfulSourceLabel } from "../../../lib/step2/truthfulSourceLabel.js";
import { useAddressPoints } from "../../../hooks/useAddressPoints.js";
import { useDemographicIndicators } from "../../../hooks/useDemographicIndicators.js";
import { usePoi } from "../../../hooks/usePoi.js";
import { describePoiAge } from "../../../lib/services/poi-api.js";
import { useSectors } from "../../../hooks/useSectors.js";
import { useServiceAnalysis } from "../../../hooks/useServiceAnalysis.js";
import { applyConfiguratorServiceChange } from "../../../lib/configuratorServiceTransition.js";
import { useTransportStops } from "../../../hooks/useTransportStops.js";
// Altri import se necessari verranno aggiunti nel prossimo step

import { Step2BottomActions } from "./step2/Step2BottomActions.jsx";
import { Step2SynthesisMessage } from "./step2/Step2SynthesisMessage.jsx";
import { Step2SummaryPanel } from "./step2/Step2SummaryPanel.jsx";
import { Step2TerritorialReportSection } from "./step2/Step2TerritorialReportSection.jsx";
import { Step2MapPanel } from "./step2/Step2MapPanel.jsx";
import { Step2PoiAssignmentPanel } from "./step2/Step2PoiAssignmentPanel.jsx";
import { Step2CapPanel } from "./step2/Step2CapPanel.jsx";
import { Step2ComunePanel } from "./step2/Step2ComunePanel.jsx";
import { Step2TerritoryControlsPanel } from "./step2/Step2TerritoryControlsPanel.jsx";
import { ServiceExplanationCard } from "./step2/ServiceExplanationCard.jsx";
import { SelectedZonesSummary } from "./step2/SelectedZonesSummary.jsx";
import { activatePointOfSale, buildZoneKpiSnapshot, deleteAndActivatePointOfSale, getCampaignZoneLabel as getCampaignZoneQuoteLabel, getPointOfSaleName, isZoneAnalysisDataUsable, nextZoneAnalysisOwner, resolveNewZoneStartingQuantity, resolvePointOfSaleCoverageAddress, sanitizeStoreName, STORE_NAME_MAX_LENGTH, summarizeCampaignZones } from "../../../lib/step2/campaignZonesModel.js";
import { projectStep2LegacyAliases } from "../../../lib/step2/buildStep2TruthModel.js";
// Budget indicativo di zona: Hand to Hand a tariffa oraria (handToHandPricing.js),
// gli altri servizi come prima (quantita' x tariffa per 1.000).
function zoneBudget(svc, qty, data) {
  return svc === "h2h" ? handToHandBaseCost(handToHandOperatorHours(data)) : qty * ((QUOTE_PRICES[svc] || 18.5) / 1000);
}

// Numero della riga di allocazione: null se assente (mai 0 inventato).
function allocationRowNumber(value, { positive = false } = {}) {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return positive && n <= 0 ? null : n;
}

export function Step2({
  data,
  setData,
  onNext,
  onBack,
  onAssistantContextChange
}) {
  const isMobile = useIsMobile();
  const svcRaw = data.selectedService || data.activeService || data.type || "d2d";
  const svcType = {
    door_to_door: "d2d",
    "door-to-door": "d2d",
    door: "d2d",
    hand_to_hand: "h2h",
    "hand-to-hand": "h2h",
    business: "b2b",
    "business-distribution": "b2b",
    business_b2b: "b2b"
  }[svcRaw] || svcRaw;
  const serviceMeta = SERVICE_META[svcType] || SERVICE_META.d2d;
  const col = getServiceAccent(svcType);
  const layers = LAYERS[svcType] || LAYERS.d2d;
  const isResidentialStep2 = serviceMeta.mode === "residential";
  const isBusinessStep2 = serviceMeta.mode === "business";
  const isFitnessSector = isBusinessStep2 && ((data.distributionTargets || []).includes('fitness') || data.businessCategory === 'fitness' || data.activityType === 'fitness' || data.targetBusiness === 'fitness');
  const showTerritoryData = isResidentialStep2 || isFitnessSector;
  const isMovementStep2 = serviceMeta.mode === "movement";
  const normalizeSavedH2HPoint = point => {
    if (!isMovementStep2 || !point) return point;
    const countryCode = point.countryCode || point.country_code || (point.source === "step1_promoter_assignment" ? "it" : null);
    return normalizeNominatimH2HBootstrapPoint(point, {
      countryCode
    });
  };
  const hydratedH2HSearchPoint = normalizeSavedH2HPoint(data.selectedSearchPoint || null);
  const hydratedH2HMunicipalityName = hydratedH2HSearchPoint?.parentComune || null;
  const hydratedH2HCity = hydratedH2HMunicipalityName ? {
    ...(data.city || {}),
    name: hydratedH2HMunicipalityName,
    label: hydratedH2HMunicipalityName,
    lat: Number(data.city?.lat ?? hydratedH2HSearchPoint.lat),
    lng: Number(data.city?.lng ?? hydratedH2HSearchPoint.lng)
  } : null;
  const hydratedH2HSelectedComuni = hydratedH2HCity ? [hydratedH2HCity] : data.selectedComuni;
  const flyerQuantityFromStep1 = isBusinessStep2 ? Number(data.businessMaterialQuantity ?? data.insertedFlyersOriginal ?? data.originalFlyerQuantity ?? data.flyerQuantity ?? data.qty ?? 0) : Number(data.insertedFlyersOriginal || data.originalFlyerQuantity || data.flyerQuantity || data.qty || 10000);
  const targetBusinessMeta = isBusinessStep2 ? getTargetBizMeta(data) : null;
  const step1OperationalLocation = isMovementStep2 ? String(data.distributionLocation || "").trim() : "";
  const step1OperationalPointType = isMovementStep2 ? String(data.distributionPointType || "").trim() : "";
  const step1OperationalPoints = isMovementStep2 ? (Array.isArray(data.operationalPoints) && data.operationalPoints.length > 0 ? data.operationalPoints : Array.isArray(data.promoterAssignments) && data.promoterAssignments.length > 0 ? data.promoterAssignments : data.selectedSearchPoint ? [data.selectedSearchPoint] : []).map(normalizeSavedH2HPoint).filter(point => Number.isFinite(Number(point?.lat)) && Number.isFinite(Number(point?.lng))).map((point, index) => ({
    ...point,
    promoterNumber: Number(point.promoterNumber || index + 1),
    label: point.label || point.location || `Punto operativo ${index + 1}`,
    pointType: point.pointType || point.distributionPointType || step1OperationalPointType,
    timeSlot: point.timeSlot || data.timeSlot || null,
    serviceDurationHours: Number(point.serviceDurationHours || data.serviceDurationHours || 4)
  })) : [];
  const promoterCountForStep2 = isMovementStep2 ? Math.max(1, Number(data.promoterCount || step1OperationalPoints.length || 1)) : 0;
  const serviceDurationForStep2 = isMovementStep2 ? Math.max(1, Number(data.serviceDurationHours || 4)) : 0;
  const configuredH2HCapacity = isMovementStep2 ? Math.max(0, Number(data.h2hEstimatedCapacity || 0), step1OperationalPoints.reduce((total, point) => total + Number(point.assignedQuantity || 0), 0), promoterCountForStep2 * serviceDurationForStep2 * H2H_FLYERS_PER_PROMOTER_HOUR) : 0;
  const step1PointTypeSearchTerm = {
    stazione: "stazione",
    piazza: "piazza",
    centro_commerciale: "centro commerciale",
    universita: "università scuola",
    fiera_evento: "fiera evento"
  }[step1OperationalPointType] || "";
  const step1OperationalQuery = step1PointTypeSearchTerm && !normalizeTerritoryName(step1OperationalLocation).includes(normalizeTerritoryName(step1PointTypeSearchTerm)) ? `${step1OperationalLocation} ${step1PointTypeSearchTerm}`.trim() : step1OperationalLocation;
  const hasSavedStep2Point = Boolean(hydratedH2HSearchPoint);
  const shouldUseStep1OperationalLocation = Boolean(step1OperationalLocation && !hasSavedStep2Point);
  const [viewMode, setViewMode] = useState("distribuzione");
  const [thLayerId, setThLayerId] = useState(layers[0]?.id || null);
  const resolveStep2City = value => {
    const raw = String(value || "").trim();
    if (!raw) return null;
    const sIntent = detectSearchIntent(raw);
    if (sIntent.intent === "address") {
      if (sIntent.parentComune === "Milano" || /\bmilano\b/i.test(raw)) {
        const milanoObj = {
          id: "milano",
          name: "Milano",
          label: "Milano",
          lat: 45.4642,
          lng: 9.19
        };
        logAddressVsMunicipalityDebug(raw, null, milanoObj, null, true, "resolve_step2_city_milano_address", raw, "address", "Milano");
        return milanoObj;
      }
      logAddressVsMunicipalityDebug(raw, null, null, null, true, "resolve_step2_city_non_milano_address_blocked", raw, "address", null);
      return null;
    }
    const normalizedRaw = normalizeTerritoryName(normalizeMunicipalityName(raw));
    if (!normalizedRaw) return null;
    if (normalizedRaw === "milano") {
      const milanoObj = {
        id: "milano",
        name: "Milano",
        label: "Milano",
        lat: 45.4642,
        lng: 9.19
      };
      logAddressVsMunicipalityDebug(raw, null, milanoObj, null, false, "resolve_step2_city_exact_milano", raw, "municipality", "Milano");
      return milanoObj;
    }
    const exactKnownCity = GEO_DATA.find(g => {
      const name = normalizeTerritoryName(normalizeMunicipalityName(g.name || g.label || ""));
      return name && name === normalizedRaw;
    });
    if (exactKnownCity) {
      logAddressVsMunicipalityDebug(raw, null, exactKnownCity, null, false, "resolve_step2_city_exact_match", exactKnownCity.name, "municipality", exactKnownCity.name);
      return exactKnownCity;
    }
    const fuzzyCity = GEO_DATA.find(g => {
      const name = normalizeTerritoryName(normalizeMunicipalityName(g.name || g.label || ""));
      return name && normalizedRaw.length >= 4 && (normalizedRaw.includes(name) || name.includes(normalizedRaw));
    }) || null;
    if (fuzzyCity) {
      logAddressVsMunicipalityDebug(raw, null, fuzzyCity, null, false, "resolve_step2_city_fuzzy_match", fuzzyCity.name, "municipality", fuzzyCity.name);
    }
    return fuzzyCity;
  };
  const initialCity = hydratedH2HCity || data.city || resolveStep2City(data.cityName) || null;
  const [search, setSearch] = useState(hydratedH2HSearchPoint?.label || (shouldUseStep1OperationalLocation ? step1OperationalLocation : data.cityName) || "");
  const [city, setCity] = useState(initialCity);
  const [radius, setRadius] = useState(data.radius || 3);
  const [selected, setSelected] = useState(() => (data.zones || []).map(canonicalZoneId));
  const [dropOpen, setDropOpen] = useState(false);
  const [showTechnicalDetails, setShowTechnicalDetails] = useState(false);
  const [showAdv, setShowAdv] = useState(false);
  const [omiExpanded, setOmiExpanded] = useState(false);
  const [detailExpanded, setDetailExpanded] = useState(false);
  const [zoneListSort, setZoneListSort] = useState("relevance");
  const [showClientZoneDetails, setShowClientZoneDetails] = useState(false);
  const [expandedZoneRows, setExpandedZoneRows] = useState(() => new Set());
  const toggleZoneRowDetail = rowKey => setExpandedZoneRows(prev => {
    const next = new Set(prev);
    if (next.has(rowKey)) next.delete(rowKey);else next.add(rowKey);
    return next;
  });
  const [showMarginalZones, setShowMarginalZones] = useState(false);
  // Comune Milano vista principale: 88 card NIL sono un dettaglio tecnico, non
  // la vista di default — collassate dietro un bottone. In Raggio (dove la
  // lista NIL è parte diretta del calcolo del raggio) e in NIL manuale (dove
  // l'utente sta scegliendo proprio le NIL) la lista resta sempre visibile.
  const [showMilanoNilList, setShowMilanoNilList] = useState(false);
  // UX Milano (§6): filtro locale della lista NIL — SOLO presentazionale, non
  // tocca `selected`/`selZones`/allocazione. Vuoto = lista completa.
  const [nilQuery, setNilQuery] = useState("");
  // Nome NIL da pre-selezionare non appena la modalità NIL manuale carica le
  // 88 zone di Milano — usato dal flusso "Brera non è un comune → seleziona
  // come NIL" (bottone nel dropdown ricerca Comune).
  const [pendingNilPreselectName, setPendingNilPreselectName] = useState(null);
  // Punto cercato PIÙ PRECISO del centroide comune ({label, lat, lng, type:
  // "nil"|"address", parentComune}). Quando presente, la modalità Raggio centra
  // cerchio/marker/query su questo punto invece che sul centroide del comune
  // (es. "Milano via Brera" → raggio da Brera, non dal Duomo). Azzerato quando
  // l'utente seleziona un nuovo comune dalla ricerca.
  const [selectedSearchPoint, setSelectedSearchPoint] = useState(hydratedH2HSearchPoint || null);
  // Un indirizzo/punto (type "address") NON deve far calcolare in automatico
  // il comune completo (88 NIL/744.299 famiglie) — solo un click esplicito su
  // "Usa Milano comune completo" lo abilita. Azzerato ogni volta che cambia il
  // punto cercato (vedi selectAddressPointInMilano), così il prossimo indirizzo
  // richiede una nuova conferma esplicita.
  // FASE 2: al rimontaggio di Step2 (es. indietro da Step3) la modalita' del
  // PV attivo si legge dalla sua zona: prima ripartiva sempre da false e una
  // zona NIL tornava "comune completo" (88 NIL) sovrascrivendo la quantita'.
  const mountActiveZone = (data.campaignZones || []).find(z => z.id === data.activeZoneId) || null;
  const [addressFullCoverageConfirmed, setAddressFullCoverageConfirmed] = useState(() => Boolean(mountActiveZone?.addressFullCoverageConfirmed));
  const [radiusSelectionConfirmed, setRadiusSelectionConfirmed] = useState(Boolean(data.radiusSelectionConfirmed || data.searchMode === "address" && ((data.zones || []).length > 0 || (data.zonesAllocation || []).length > 0)));
  const [activeMapLayers, setActiveMapLayers] = useState(() => defaultLayerState(svcType));
  const [dismissedAdvisoryRadius, setDismissedAdvisoryRadius] = useState(null);
  useEffect(() => {
    if (!data.selectedService && !data.activeService && !data.type) {
      setData(d => ({
        ...d,
        type: "d2d",
        selectedService: "d2d",
        activeService: "d2d"
      }));
    }
  }, [data.selectedService, data.activeService, data.type, setData]);
  const [isAdminView, setIsAdminView] = useState(false);
  // Toolbar GIS a icone su Step2Map (Confini/DUSAF/Densità/OMI/POI/Satellite)
  // — solo controlli di visualizzazione, nessun impatto su KPI/formule/backend.
  // ON/OFF, popup e stile vivono in Step2Map; qui restano solo i due stati
  // che riflettono dati/logica di proprietà di Step2 (confine e basemap).
  const [mapConfiniOn, setMapConfiniOn] = useState(true);
  const [mapBasemap, setMapBasemap] = useState("standard");
  const [showLayerMenu, setShowLayerMenu] = useState(false);
  const [partialCoverageConfirmed, setPartialCoverageConfirmed] = useState(false);
  const [coverageDecision, setCoverageDecision] = useState(normalizeCoverageDecision(data.coverageDecision));
  const [availableFlyers, setAvailableFlyers] = useState(() => isBusinessStep2 ? Number(data.businessMaterialQuantity ?? data.availableFlyers ?? data.flyerQuantity ?? data.qty ?? 0) : Number(data.availableFlyers || data.flyerQuantity || data.qty || 10000));
  const [manualFlyers, setManualFlyers] = useState(Number(data.manualFlyers || 0) || "");
  // Surplus decision (quantity > recommendedFlyers with 100% municipality coverage):
  // "reduce_to_recommended" | "extra_frequency" | "expand_area". Independent of
  // coverageDecision, which handles the shortage (partial coverage) case.
  const [coverageStrategy, setCoverageStrategy] = useState(data.coverageStrategy || null);
  // PV attivo "adesso": le operazioni asincrone (await) confrontano il PV di
  // partenza con questo prima di scrivere, per non toccare un altro PV.
  const milanoSelectionRevisionRef = useRef(0);
  const activeZoneIdRef = useRef(data.activeZoneId);
  activeZoneIdRef.current = data.activeZoneId;
  const [geocodeSuggestions, setGeocodeSuggestions] = useState([]);
  const [addressSearchError, setAddressSearchError] = useState("");
  const nominatimLastSubmitRef = useRef(0);
  const nominatimRequestRunningRef = useRef(false);
  const currentGeocodeSearchRef = useRef("");
  const explicitGeocodeRevisionRef = useRef(0);
  const currentGeocodeZoneRef = useRef(data.activeZoneId || null);
  const [manualPinMode, setManualPinMode] = useState(false);
  const [allocationMode, setAllocationMode] = useState(data.allocationMode || "auto");
  const [manualAssignments, setManualAssignments] = useState(data.manualAssignments || {});
  // Ordine di priorità per la modalità "Priorità" (solo modalità Comuni):
  // array di zone id nell'ordine scelto dall'utente. Non usato/non mostrato
  // in modalità Raggio.
  const [comuniPriorityOrder, setComuniPriorityOrder] = useState(data.comuniPriorityOrder || []);
  const initialSearchMode = shouldUseStep1OperationalLocation ? "address" : data.searchMode || "municipality";
  const [searchMode, setSearchMode] = useState(initialSearchMode);
  // Reset difensivo: "Priorità" esiste solo in modalità Comuni. Se l'utente
  // passa a Raggio/CAP mentre era attiva, si torna ad "auto" — Raggio non
  // deve mai vedere/usare questa modalità.
  currentGeocodeSearchRef.current = search;
  currentGeocodeZoneRef.current = data.activeZoneId || null;
  // Public Nominatim is never called by autocomplete. This deliberately
  // requires an explicit Enter/click and limits calls to <= 1/s per client.
  // A server-wide quota must be enforced by a shared proxy before scaling.
  const searchNominatimOnSubmit = useCallback(async query => {
    const submitted = String(query || '').trim();
    const submittedZoneId = data.activeZoneId || null;
    if (submitted.length < 2 || nominatimRequestRunningRef.current) return;
    if (Date.now() - nominatimLastSubmitRef.current < 1000) {
      setAddressSearchError('Attendi almeno un secondo prima di ripetere la ricerca.');
      return;
    }
    nominatimLastSubmitRef.current = Date.now();
    nominatimRequestRunningRef.current = true;
    // Invalidate any already scheduled autocomplete for this search.
    ++explicitGeocodeRevisionRef.current;
    setAddressSearchError('Ricerca puntuale in corso…');
    try {
      const params = buildExplicitNominatimParams(submitted);
      const response = await fetch(`https://nominatim.openstreetmap.org/search?${params}`);
      if (!response.ok) throw new Error(`Nominatim ${response.status}`);
      const rows = await response.json();
      const intent = detectSearchIntent(submitted);
      const results = rows.map(f => {
        const type = f.addresstype || f.type || f.class || null;
        if (intent.intent === 'address' && hasExplicitCivicComponents(f)) {
          return { ...normalizeNominatimGeocodeResult(f, { addressLike: true }), placeType: 'address', source: 'nominatim' };
        }
        return (intent.intent === 'address' && isAddressLikePlaceType(type))
          ? normalizeNominatimGeocodeResult(f, { addressLike: true })
          : normalizeLocationResult(f, 'nominatim');
      }).filter(Boolean);
      if (currentGeocodeSearchRef.current.trim() !== submitted || currentGeocodeZoneRef.current !== submittedZoneId) return;
      setGeocodeSuggestions(rankLocationResults(results, submitted));
      setAddressSearchError(results.some(result => matchesRequestedCivic(submitted, result) && (intent.parentComune !== 'Milano' || isGeocoderResultInMilanoComune(result)))
        ? ''
        : 'Nessun civico esatto verificato. Un quartiere o una via senza numero non sono un indirizzo preciso.');
      setDropOpen(true);
    } catch {
      if (currentGeocodeSearchRef.current.trim() === submitted && currentGeocodeZoneRef.current === submittedZoneId) {
        setAddressSearchError('Ricerca puntuale non disponibile. Riprova più tardi oppure scegli un punto sulla mappa.');
        setDropOpen(true);
      }
    } finally {
      nominatimRequestRunningRef.current = false;
    }
  }, [data.activeZoneId]);
  useEffect(() => {
    if (searchMode !== "municipality" && allocationMode === "priority") setAllocationMode("auto");
  }, [searchMode, allocationMode]);
  // Tracks user-INTENDED mode (only updated via tab clicks or zone switch).
  // Used as the gate in zonesInRadius to block stale "address" results from
  // overriding a municipality session when the user never clicked the Raggio tab.
  const userModeRef = useRef(initialSearchMode);
  const step1LocationBootstrapRef = useRef("");
  // Timestamp of the last municipality (city) change. React commits the new
  // `city`/`selectedMunicipality` synchronously during render, but the API
  // hook's `loading` flag only flips to true in a *subsequent* effect pass —
  // for one or more renders in between, `apiZones` still reflects the OLD
  // city while the selected name is already the NEW one. This grace window
  // lets zonesInRadius treat that gap as "waiting", not a real mismatch.
  const municipalitySwitchAtRef = useRef(0);
  const [municipalityBoundary, setMunicipalityBoundary] = useState(null);
  // Cache dei confini già scaricati da Nominatim, per nome comune normalizzato:
  // evita di ripetere la fetch di rete ogni volta che si torna alla modalit�
  // Comune dopo essere passati per Raggio (vedi effect sotto).
  const municipalityBoundaryCacheRef = useRef(new Map());
  const [hiddenBoundaries, setHiddenBoundaries] = useState([]);
  const [selectedComuni, setSelectedComuni] = useState(hydratedH2HSelectedComuni || (initialCity ? [initialCity] : []));
  useEffect(() => {
    if (isStep2DebugEnabled()) {
      debugStep2Log("[MULTI_ZONE_STATE]", {
        selectedComuni: selectedComuni.map(z => ({
          id: z.id,
          name: z.label || z.name
        }))
      });
    }
  }, [selectedComuni]);
  const [pendingAddMunicipality, setPendingAddMunicipality] = useState(false);
  const [duplicateComuneNotice, setDuplicateComuneNotice] = useState("");
  const selectedMunicipalityItems = useMemo(() => {
    const rawItems = Array.isArray(selectedComuni) && selectedComuni.length > 0 ? selectedComuni : city ? [city] : [];
    const byKey = new Map();
    rawItems.forEach(item => {
      if (!item) return;
      const obj = typeof item === "string" ? {
        name: item,
        comune: item
      } : item;
      const label = obj.comune || obj.name || obj.label || obj.comune_name || obj.municipality_name || "";
      const norm = normalizeMunicipalityName(label);
      const key = getMunicipalityDedupKey(obj) || norm;
      if (key && norm && !byKey.has(key)) byKey.set(key, obj);
    });
    return Array.from(byKey.values());
  }, [selectedComuni, city]);
  const selectedMunicipalityNames = useMemo(() => selectedMunicipalityItems.map(item => item?.comune || item?.name || item?.label || item?.comune_name || item?.municipality_name || "").filter(Boolean), [selectedMunicipalityItems]);
  const selectedMunicipalitySummary = useMemo(() => selectedMunicipalityItems.map(item => ({
    id: item?.id || item?.placeId || item?.place_id || null,
    name: item?.comune || item?.name || item?.label || item?.comune_name || item?.municipality_name || "",
    displayName: item?.displayName || item?.label || item?.name || "",
    frazione: item?.localita || item?.frazione || null,
    localita: item?.localita || item?.frazione || null,
    comune: item?.comune || item?.name || "",
    lat: Number.isFinite(Number(item?.lat)) ? Number(item.lat) : null,
    lng: Number.isFinite(Number(item?.lng)) ? Number(item.lng) : null,
    istat_code: item?.istat_code || item?.municipalityCode || item?.municipality_code || null,
    province: item?.provincia || item?.prov || item?.province || item?.county || null,
    source: item?.source || null
  })).filter(item => item.name), [selectedMunicipalityItems]);
  const selectedMunicipalityDisplayLabel = selectedMunicipalityNames.length > 1 ? `${selectedMunicipalityNames.length} comuni completi` : (selectedMunicipalityItems[0]?.displayName || selectedMunicipalityItems[0]?.label || selectedMunicipalityNames[0] || "");
  const activePointOfSaleForSearch = (data.campaignZones || []).find(zone => zone.id === data.activeZoneId);
  const searchedLocation = data.campaignZones?.length > 1
    ? activePointOfSaleForSearch?.selectedSearchPoint?.label || activePointOfSaleForSearch?.city?.label || activePointOfSaleForSearch?.cityName || ""
    : data.searchedLocation || "";
  const selectPrimaryMunicipality = useCallback(comune => {
    if (!comune) return;
    const normalizedComune = {
      ...comune,
      name: comune.comune || comune.name,
      label: comune.displayName || comune.label || comune.name,
      displayName: comune.displayName || comune.label || comune.name,
      comune: comune.comune || comune.name,
      localita: comune.localita || null,
      frazione: comune.localita || comune.frazione || null,
      provincia: comune.provincia || comune.prov || null,
      prov: comune.provincia || comune.prov || null,
    };
    if (isStep2DebugEnabled()) {
      debugStep2Log("[STEP2_MULTI_COMUNE_STATE_DEBUG]", {
        action: "selectPrimaryMunicipality",
        target: normalizedComune.displayName || normalizedComune.label || normalizedComune.name
      });
    }
    setCity(normalizedComune);
    setSelectedComuni([normalizedComune]);
    setSearch(normalizedComune.displayName || normalizedComune.label || normalizedComune.name || "");
    setDropOpen(false);
    setSelected([]);
    setSelectedSearchPoint(null);
    setAddressFullCoverageConfirmed(false);
    setRadiusSelectionConfirmed(false);
    setCoverageDecision(null);
    setCoverageStrategy(null);
    setPartialCoverageConfirmed(false);
    setAddressSearchError("");
    setPendingAddMunicipality(false);
    if (userModeRef.current !== "municipality") {
      userModeRef.current = "municipality";
      setSearchMode("municipality");
    }
  }, []);
  const selectMunicipalityAsRadiusCenter = useCallback(comune => {
    if (!comune) return;
    const normalizedComune = {
      ...comune,
      name: comune.comune || comune.name,
      label: comune.displayName || comune.label || comune.name,
      displayName: comune.displayName || comune.label || comune.name,
      comune: comune.comune || comune.name,
      localita: comune.localita || null,
      frazione: comune.localita || comune.frazione || null,
      provincia: comune.provincia || comune.prov || null,
      prov: comune.provincia || comune.prov || null,
    };
    userModeRef.current = "address";
    setSearchMode("address");
    setCity(normalizedComune);
    setSelectedComuni([normalizedComune]);
    setSearch(normalizedComune.displayName || normalizedComune.label || normalizedComune.name || "");
    setDropOpen(false);
    setSelected([]);
    setSelectedSearchPoint(null);
    setAddressFullCoverageConfirmed(false);
    setRadiusSelectionConfirmed(true);
    setCoverageDecision(null);
    setCoverageStrategy(null);
    setPartialCoverageConfirmed(false);
    setAddressSearchError("");
    setPendingAddMunicipality(false);
  }, []);
  const selectOperationalPoint = useCallback((pointLabel, point, source = "step2_search") => {
    if (!point || !Number.isFinite(Number(point.lat)) || !Number.isFinite(Number(point.lng))) return false;
    const fullText = `${point.city || point.comune || point.municipality || ""} ${point.fullName || point.name || ""} ${pointLabel || ""}`;
    const parentName = point.city || point.comune || point.municipality || GEO_DATA.find(known => {
      const normalizedKnown = normalizeMunicipalityName(known.name || known.label || "");
      return normalizedKnown && normalizeMunicipalityName(fullText).includes(normalizedKnown);
    })?.name || null;
    const knownParent = resolveStep2City(parentName);
    const parentCity = knownParent || (parentName ? {
      id: `operational_${normalizeMunicipalityName(parentName).replace(/\s+/g, "_")}`,
      name: parentName,
      label: parentName,
      lat: Number(point.lat),
      lng: Number(point.lng)
    } : null);
    if (!parentCity) return false;
    const operationalPoint = {
      label: pointLabel || point.label || point.name || "Punto operativo",
      lat: Number(point.lat),
      lng: Number(point.lng),
      type: "operational_point",
      parentComune: parentCity.label || parentCity.name,
      city: parentCity.label || parentCity.name,
      postcode: point.postcode || null,
      province: point.province || null,
      providerPlaceId: point.providerPlaceId || point.id || null,
      precision: point.placeType || point.type || "poi",
      source
    };
    userModeRef.current = "address";
    setSearchMode("address");
    setCity(parentCity);
    setSelectedComuni([parentCity]);
    setSearch(operationalPoint.label);
    setSelectedSearchPoint(operationalPoint);
    setSelected([]);
    setDropOpen(false);
    setAddressFullCoverageConfirmed(false);
    setRadiusSelectionConfirmed(true);
    setCoverageDecision(null);
    setCoverageStrategy(null);
    setPartialCoverageConfirmed(false);
    setAddressSearchError("");
    setPendingAddMunicipality(false);
    return true;
  }, []);
  useEffect(() => {
    if (!isMovementStep2 || !step1OperationalLocation || hasSavedStep2Point) return undefined;
    const bootstrapKey = normalizeMunicipalityName(step1OperationalQuery);
    if (!bootstrapKey || step1LocationBootstrapRef.current === bootstrapKey) return undefined;
    step1LocationBootstrapRef.current = bootstrapKey;
    let cancelled = false;
    const controller = new AbortController();
    (async () => {
      try {
        const params = new URLSearchParams({
          q: step1OperationalQuery,
          countrycodes: "it",
          format: "json",
          addressdetails: "1",
          limit: "6"
        });
        const response = await fetch(`https://nominatim.openstreetmap.org/search?${params}`, {
          signal: controller.signal
        });
        const rows = await response.json();
        if (cancelled || !Array.isArray(rows) || rows.length === 0) return;
        const wantsStation = /\b(stazione|station|fermata|metro)\b/i.test(step1OperationalQuery) || step1OperationalPointType === "stazione";
        const ranked = [...rows].sort((a, b) => {
          const score = row => {
            const typeText = `${row.type || ""} ${row.addresstype || ""} ${row.class || ""} ${row.display_name || ""}`;
            return (wantsStation && /station|railway|halt|stop|stazione/i.test(typeText) ? 10 : 0) + (row.importance || 0);
          };
          return score(b) - score(a);
        });
        const best = normalizeNominatimH2HBootstrapPoint(ranked[0]);
        const label = best.name || step1OperationalQuery;
        selectOperationalPoint(label, best, "step1_distribution_location");
      } catch (error) {
        if (error?.name !== "AbortError") {
          step1LocationBootstrapRef.current = "";
          debugStep2Warn("[STEP1_OPERATIONAL_LOCATION_GEOCODE_FAILED]", {
            location: step1OperationalLocation,
            pointType: step1OperationalPointType,
            query: step1OperationalQuery,
            error: error?.message
          });
        }
      }
    })();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [isMovementStep2, step1OperationalLocation, step1OperationalPointType, step1OperationalQuery, hasSavedStep2Point, selectOperationalPoint]);
  const appendMunicipalityToActiveZone = useCallback(comune => {
    if (!comune) return;
    const normalizedComune = {
      ...comune,
      name: comune.comune || comune.name,
      label: comune.displayName || comune.label || comune.name,
      displayName: comune.displayName || comune.label || comune.name,
      comune: comune.comune || comune.name,
      localita: comune.localita || null,
      frazione: comune.localita || comune.frazione || null,
      provincia: comune.provincia || comune.prov || null,
      prov: comune.provincia || comune.prov || null,
    };
    const newKey = getMunicipalityDedupKey(normalizedComune);
    if (!newKey) return;
    setSelectedComuni(prevRaw => {
      // Aperto da Step 1 / URL la lista puo' essere vuota con il solo comune
      // principale in `city`: senza questo l'aggiunta lo perdeva.
      const prev = Array.isArray(prevRaw) && prevRaw.length > 0 ? prevRaw : (city ? [city] : []);
      const existingKeys = new Set((prev || []).map(c => getMunicipalityDedupKey(c)).filter(Boolean));
      if (existingKeys.has(newKey)) {
        if (isStep2DebugEnabled()) {
          debugStep2Log("[STEP2_MULTI_COMUNE_STATE_DEBUG]", {
            action: "appendMunicipality_duplicate_prevented",
            target: normalizedComune.displayName || normalizedComune.label || normalizedComune.name,
            existingKeys: Array.from(existingKeys)
          });
        }
        setDuplicateComuneNotice(`Il comune "${normalizedComune.comune || normalizedComune.name}" è già presente nella selezione.`);
        setTimeout(() => setDuplicateComuneNotice(""), 4000);
        return prev;
      }
      const next = [...(prev || []), normalizedComune];
      if (isStep2DebugEnabled()) {
        debugStep2Log("[STEP2_MULTI_COMUNE_STATE_DEBUG]", {
          action: "appendMunicipality_success",
          added: normalizedComune.displayName || normalizedComune.label || normalizedComune.name,
          total: next.length
        });
      }
      return next;
    });
    if (!city) {
      setCity(normalizedComune);
    }
    setSearch("");
    setDropOpen(false);
    setPendingAddMunicipality(false);
    setSelectedSearchPoint(null);
    setRadiusSelectionConfirmed(false);
  }, [city]);
  const removeMunicipalityFromActiveZone = useCallback(targetNormOrId => {
    if (!targetNormOrId) return;
    setSelectedComuni(prev => {
      const next = (prev || []).filter(c => {
        const norm = normalizeMunicipalityName(c.label || c.name || "");
        const id = String(c.id || "");
        const code = String(c.istat_code || c.municipalityCode || c.municipality_code || "");
        return norm !== targetNormOrId && id !== targetNormOrId && code !== targetNormOrId;
      });
      if (isStep2DebugEnabled()) {
        debugStep2Log("[STEP2_MULTI_COMUNE_STATE_DEBUG]", {
          action: "removeMunicipality",
          target: targetNormOrId,
          remaining: next.length
        });
      }
      if (next.length === 0) {
        setCity(null);
        setMunicipalityBoundary(null);
        setSelectedSearchPoint(null);
      } else if (city && normalizeMunicipalityName(city.label || city.name || "") === targetNormOrId) {
        setCity(next[0] || null);
      }
      return next;
    });
  }, [city]);
  const [capSuggestions, setCapSuggestions] = useState([]);
  const [capSearchLoading, setCapSearchLoading] = useState(false);
  const [selectedCaps, setSelectedCaps] = useState(data.selectedCaps || []);
  const [capDataMap, setCapDataMap] = useState(data.capDataMap || {});
  const [techAccordion, setTechAccordion] = useState({
    zonaAttiva: true,
    telemetria: false,
    omi: false,
    demografia: false,
    score: false,
    fonti: false
  });
  const toggleTechAccordion = key => setTechAccordion(prev => ({
    ...prev,
    [key]: !prev[key]
  }));
  const [openOutputPopover, setOpenOutputPopover] = useState(null);
  const activeZoneForRadius = data.campaignZones?.find(z => z.id === data.activeZoneId) || null;
  // TICKET — COVERAGE MODE STATE MACHINE: contesto indirizzo PERSISTENTE per
  // la Zona. Salvato una sola volta dopo la ricerca (Via Antonio Oroboni ->
  // Milano + NIL vicina BRUZZANO) e MAI cancellato dai passaggi di modalità
  // (Comune completo / Raggio / NIL). Serve a rendere ogni modalità
  // reversibile senza reinserire l'indirizzo.
  // ISOLAMENTO PV: solo l'indirizzo del PV attivo. Il fallback top-level vale
  // solo con un PV (bozze legacy): con piu' PV apparteneva a un altro punto
  // vendita ("Raggio da <indirizzo altrui>", tab Raggio che copiava l'indirizzo).
  const coverageAddress = activeZoneForRadius ? resolvePointOfSaleCoverageAddress(activeZoneForRadius, data.campaignZones, data.coverage) : data.coverage?.address || null;
  const persistCoverageAddress = useCallback((patch) => {
    if (!patch) return;
    setData(prev => {
      const merge = (existing) => ({
        label: patch.label ?? existing?.label ?? null,
        lat: Number.isFinite(Number(patch.lat)) ? Number(patch.lat) : (existing?.lat ?? null),
        lng: Number.isFinite(Number(patch.lng)) ? Number(patch.lng) : (existing?.lng ?? null),
        municipality: patch.municipality ?? existing?.municipality ?? null,
        nearestNilId: patch.nearestNilId ?? existing?.nearestNilId ?? null,
        nearestNilName: patch.nearestNilName ?? existing?.nearestNilName ?? null,
      });
      // A late effect originating from a previous PV must not write into the
      // currently selected point of sale.
      if (prev.activeZoneId !== data.activeZoneId) return prev;
      const nextTop = merge(prev.coverage?.address);
      const zones = (prev.campaignZones || []).map(z => z.id === prev.activeZoneId
        ? { ...z, coverage: { ...(z.coverage || {}), address: merge(z.coverage?.address) } }
        : z);
      return { ...prev, coverage: { ...(prev.coverage || {}), address: nextTop }, campaignZones: zones };
    });
  }, [setData, data.activeZoneId]);
  const activeAreaTab = searchMode === "municipality" ? "comune" : searchMode === "address" ? "raggio" : "cap";
  const selectionMode = activeAreaTab;
  const territoryMode = searchMode === "municipality" ? "full_municipality" : searchMode === "address" ? "radius" : "cap";
  const isComuneMode = activeAreaTab === "comune";
  const isRadiusMode = activeAreaTab === "raggio";
  const isCapMode = activeAreaTab === "cap";
  // Modalità "NIL / Quartieri" manuale (solo Milano, tab Comune): quando attiva,
  // le NIL scelte manualmente diventano l'area principale (areaMode "custom_zone").
  // Quando spenta, Comune Milano = comune completo (aggregato di TUTTE le NIL),
  // mai la prima NIL (es. DUOMO) come fallback silenzioso.
  const [nilManualMode, setNilManualMode] = useState(() => Boolean(mountActiveZone?.nilManualMode));
  // Indirizzo/punto selezionato (Corso Como, Via Brera-come-indirizzo, ecc.)
  // mentre si è sul tab Comune: NON deve calcolare automaticamente il comune
  // completo (88 NIL/744.299 famiglie) finché l'utente non conferma
  // esplicitamente "Usa Milano comune completo" — vedi box dedicato in JSX.
  // nilManualMode ESCLUSO apposta: cliccando "Seleziona NIL/quartiere vicino"
  // si passa a quella modalità, che ha già la sua UI di selezione dedicata.
  // Safety net indipendente dal placeType del geocoder (inaffidabile per
  // luoghi ambigui, es. "Corso Como" taggato come area/locality invece che
  // indirizzo): se il testo cercato contiene ancora un odonimo + "milano" ED
  // è stato selezionato proprio il comune Milano, tratta comunque come
  // indirizzo non confermato — anche se selectedSearchPoint non fosse stato
  // valorizzato per qualche motivo lato geocoder.
  const searchLooksLikeMilanoAddress = ADDRESS_INTENT_RE.test(search) && /\bmilano\b/i.test(search) && normalizeMunicipalityName(city?.label || city?.name) === "milano";
  const hasUnconfirmedAddressPoint = isComuneMode && !addressFullCoverageConfirmed && !nilManualMode && !addressSearchError && Boolean(selectedSearchPoint?.type === "address" && Number.isFinite(Number(selectedSearchPoint?.lat)) && Number.isFinite(Number(selectedSearchPoint?.lng)));
  const usingMunicipalityFullCoverage = isComuneMode && !hasUnconfirmedAddressPoint;
  const selectedComune = city || selectedComuni && selectedComuni[0] || null;
  // Centro del raggio, con priorità: punto/indirizzo/NIL cercato → centroide
  // comune. Usato SOLO in modalità Raggio: Comune resta sul confine comunale,
  // e la query tecnica NIL Milano resta sul centroide (sweep 15km completo).
  const hasSearchPoint = Boolean(selectedSearchPoint && Number.isFinite(Number(selectedSearchPoint.lat)) && Number.isFinite(Number(selectedSearchPoint.lng)));
  const radiusCenterSource = isRadiusMode ? hasSearchPoint ? selectedSearchPoint.type || "address" : "municipality" : null;
  const radiusCenter = isRadiusMode && hasSearchPoint ? {
    lat: Number(selectedSearchPoint.lat),
    lng: Number(selectedSearchPoint.lng),
    label: selectedSearchPoint.label || null
  } : city ? {
    lat: city.lat,
    lng: city.lng,
    label: city.label || city.name || null
  } : null;
  const radiusCenterIsPreciseAddress = Boolean(hasSearchPoint && selectedSearchPoint?.type === 'address' && selectedSearchPoint?.houseNumber);
  const radiusCenterDisplayLabel = hasSearchPoint
    ? (radiusCenterIsPreciseAddress ? selectedSearchPoint.label : `Centro indicativo: ${selectedSearchPoint?.label || 'punto selezionato'}`)
    : (city?.label || city?.name)
      ? (normalizeMunicipalityName(city.label || city.name) === 'milano'
        ? 'Centro del comune di Milano (non civico)'
        : `Centro indicativo della zona: ${city.label || city.name} (non civico)`)
      : 'Centro geografico non confermato';
  // "city" per la mappa: in Raggio col punto cercato, marker e cerchio si
  // centrano sul punto (Via Brera / NIL Brera); in Comune con indirizzo NON
  // ancora confermato, il marker resta sul punto cercato invece che sul
  // centroide Milano — evita di mostrare il confine comunale come "scelta
  // finale" mentre l'utente non ha ancora deciso comune/raggio/NIL.
  const mapCenterOverride = isRadiusMode ? hasSearchPoint ? radiusCenter : null : (hasUnconfirmedAddressPoint || nilManualMode) && hasSearchPoint ? {
    lat: Number(selectedSearchPoint.lat),
    lng: Number(selectedSearchPoint.lng),
    label: selectedSearchPoint.label || null
  } : null;
  const mapCityForStep2 = mapCenterOverride && city ? {
    ...city,
    lat: mapCenterOverride.lat,
    lng: mapCenterOverride.lng,
    label: mapCenterOverride.label || city.label,
    name: mapCenterOverride.label || city.name
  } : city;
  const rawRadiusKm = Number(radius ?? activeZoneForRadius?.radiusKm ?? activeZoneForRadius?.radius ?? data.radiusKm ?? data.radius ?? 3);
  const radiusKm = isComuneMode ? null : rawRadiusKm || 3;
  const selectedRadius = radiusKm;
  const radiusMeters = radiusKm != null ? radiusKm * 1000 : null;
  const quantityForAnalysis = Number(activeZoneForRadius?.assigned_flyers || data.qty || 10000);
  const prevActiveZoneIdRef = useRef(null);
  // FASE 1 MULTI-ZONE: id della zona i cui valori sono ATTUALMENTE caricati
  // negli state locali (city/radius/selected/...). Al cambio zona c'e' un
  // render in cui data.activeZoneId e' gia' la nuova zona ma gli state locali
  // sono ancora quelli della precedente: in quel render gli effect che
  // scrivono nella zona attiva NON devono girare, altrimenti copiano la zona
  // precedente nella nuova (riprodotto: "+ Aggiungi" -> Zona 2 eredita Monza).
  const [localZoneId, setLocalZoneId] = useState(data.activeZoneId || null);

  // Crea la/le zone iniziali della campagna. Usata al mount e quando
  // l'elenco zone torna vuoto mentre lo Step 2 e' aperto (cambio servizio
  // dai pulsanti Door to Door / Hand to Hand / Business, 2026-11-17): senza
  // una zona il gate dello Step 2 resta bloccato per sempre.
  const initializeCampaignZones = () => {
      const defaultZoneId = "zone_" + Date.now();
      const flyerQuantityFromStep1 = data.qty || 10000;
      const initialZoneCount = data.zoneCountIntent === "few" ? 2 : data.zoneCountIntent === "multi" ? 3 : 1;
      const makeInitialZone = index => ({
        id: defaultZoneId,
        zone_label: `Zona ${index + 1}`,
        store_name: data.storeName || "",
        service_type: svcType,
        service_variant: data.flyerFormat || "a5",
        assigned_flyers: flyerQuantityFromStep1,
        assigned_budget: zoneBudget(svcType, flyerQuantityFromStep1, data),
        coverage_percent: 100,
        recommended_flyers: flyerQuantityFromStep1,
        searchMode: index === 0 ? data.searchMode || "municipality" : "municipality",
        city: index === 0 ? data.city || initialCity || null : null,
        cityName: index === 0 ? data.cityName || initialCity?.label || initialCity?.name || "" : "",
        radius: index === 0 ? data.radiusKm || data.radius || 3 : 3,
        radiusKm: index === 0 ? data.radiusKm || data.radius || 3 : 3,
        selected: index === 0 ? data.zones || [] : [],
        selectedCaps: index === 0 ? data.selectedCaps || [] : [],
        capDataMap: index === 0 ? data.capDataMap || {} : {},
        manualAssignments: index === 0 ? data.manualAssignments || {} : {},
        allocationMode: data.allocationMode || "auto",
        coverageMode: null,
        availableFlyers: flyerQuantityFromStep1,
        manualFlyers: null,
        finalFlyers: flyerQuantityFromStep1,
        calculationStatus: "idle",
        startDate: data.startDate || "",
        endDate: data.endDate || "",
        activeMapLayers: defaultLayerState(svcType)
      });
      const initZone = makeInitialZone(0);
      const initialZones = Array.from({
        length: initialZoneCount
      }, (_, index) => index === 0 ? initZone : {
        ...makeInitialZone(index),
        id: `zone_${Date.now()}_${index}`
      });
      setData(prev => ({
        ...prev,
        campaignZones: initialZones,
        activeZoneId: defaultZoneId,
        selectedService: svcType,
        activeService: svcType,
        type: svcType,
        flyerQuantityFromStep1: flyerQuantityFromStep1,
        qty: flyerQuantityFromStep1,
        flyerQuantity: flyerQuantityFromStep1,
        // FASE 1 MULTI-ZONE: quantita' di partenza della CAMPAGNA (Step1),
        // registrata una sola volta alla creazione della prima zona. Le zone
        // aggiunte dopo partono da qui, mai dalla quantita' finale di
        // un'altra zona (data.qty segue la zona attiva).
        campaignBaseQuantity: flyerQuantityFromStep1
      }));
      prevActiveZoneIdRef.current = defaultZoneId;
      setLocalZoneId(defaultZoneId);
  };

  // Mount Prefill / Initialization effect
  useEffect(() => {
    if (!data.campaignZones || data.campaignZones.length === 0) {
      initializeCampaignZones();
    } else if (!data.activeZoneId && data.campaignZones.length > 0) {
      const activeZone = data.campaignZones[0];
      setData(prev => ({
        ...prev,
        activeZoneId: activeZone.id,
        selectedService: activeZone.service_type || "d2d",
        activeService: activeZone.service_type || "d2d",
        type: activeZone.service_type || "d2d",
        flyerQuantityFromStep1: activeZone.assigned_flyers || 10000,
        qty: activeZone.assigned_flyers || 10000,
        flyerQuantity: activeZone.assigned_flyers || 10000,
        flyerFormat: activeZone.service_variant || "a5"
      }));
      prevActiveZoneIdRef.current = activeZone.id;
      setLocalZoneId(activeZone.id);
    } else {
      prevActiveZoneIdRef.current = data.activeZoneId;
      setLocalZoneId(data.activeZoneId);
    }
  }, []);

  // Cambio servizio nello Step 2: applyConfiguratorServiceChange azzera
  // campaignZones (territorio e pianificazione del servizio precedente).
  // Lo Step 2 resta montato, quindi la zona va ricreata qui per il nuovo
  // servizio; il primo render e' gestito dall'effect di mount.
  const zoneInitMountedRef = useRef(false);
  const campaignZonesEmpty = !Array.isArray(data.campaignZones) || data.campaignZones.length === 0;
  useEffect(() => {
    if (!zoneInitMountedRef.current) {
      zoneInitMountedRef.current = true;
      return;
    }
    if (campaignZonesEmpty) initializeCampaignZones();
  }, [campaignZonesEmpty]); // eslint-disable-line react-hooks/exhaustive-deps

  // Load active zone to local states when activeZoneId changes
  useEffect(() => {
    if (!data.activeZoneId || !data.campaignZones || data.campaignZones.length === 0) return;
    const activeZone = data.campaignZones.find(z => z.id === data.activeZoneId);
    if (!activeZone) return;
    const resolvedCity = activeZone.city || resolveStep2City(activeZone.cityName || activeZone.zone_label) || null;

    // Load only if activeZoneId actually changed to avoid overwriting typed input
    if (prevActiveZoneIdRef.current !== data.activeZoneId || !city && resolvedCity) {
      const isZoneSwitch = prevActiveZoneIdRef.current !== data.activeZoneId;
      prevActiveZoneIdRef.current = data.activeZoneId;
      const inferredRadiusConfirmed = Boolean(activeZone.radiusSelectionConfirmed || activeZone.searchMode === "address" && ((activeZone.selected || []).length > 0 || (activeZone.zonesAllocation || []).length > 0));

      // Update local states
      if (isZoneSwitch) {
        // Preserve the exact address in the editable search field when moving
        // between points of sale. Restoring just "Milano" hides the selected
        // civic even though the saved radius still uses its coordinates.
        setSearch(activeZone.selectedSearchPoint?.label || activeZone.cityName || resolvedCity?.name || "");
        setGeocodeSuggestions([]);
        setDropOpen(false);
      }
      setCity(resolvedCity);
      setSelectedComuni(prev => isZoneSwitch ? activeZone.selectedComuni || (resolvedCity ? [resolvedCity] : []) : prev && prev.length > 0 ? prev : activeZone.selectedComuni || (resolvedCity ? [resolvedCity] : []));
      setPendingAddMunicipality(false);
      setRadius(activeZone.radiusKm || activeZone.radius || 3);
      setSelected((activeZone.selected || []).map(canonicalZoneId));
      setSelectedCaps(activeZone.selectedCaps || []);
      setCapDataMap(activeZone.capDataMap || {});
      setManualAssignments(activeZone.manualAssignments || {});
      setAllocationMode(activeZone.allocationMode || "auto");
      setCoverageDecision(normalizeCoverageDecision(activeZone.coverageDecision));
      setCoverageStrategy(activeZone.coverageStrategy || null);
      setAvailableFlyers(Number(activeZone.availableFlyers || activeZone.assigned_flyers || data.availableFlyers || data.qty || 10000));
      setManualFlyers(Number(activeZone.manualFlyers || 0) || "");
      setRadiusSelectionConfirmed(inferredRadiusConfirmed);
      // Su un vero cambio zona il punto ricerca e' SOLO quello della zona:
      // il fallback top-level (= zona precedente) spostava il centro di una
      // zona Raggio sul centro dell'altra.
      setSelectedSearchPoint(isZoneSwitch ? activeZone.selectedSearchPoint || null : activeZone.selectedSearchPoint || data.selectedSearchPoint || null);
      // Only restore searchMode on an actual zone switch — not on the city-resolution
      // fallback path (!city && resolvedCity), which would overwrite the user's current tab
      // with a stale "address" value saved from a previous session.
      if (isZoneSwitch) {
        const zoneMode = activeZone.searchMode || "municipality";
        userModeRef.current = zoneMode;
        setSearchMode(zoneMode);
        // Modalita' Milano per zona: NIL manuale (custom_zone) e conferma
        // "comune completo" vanno ripristinate, altrimenti una zona NIL
        // tornava "Comune completo" dopo Zona A -> Zona B -> Zona A.
        setNilManualMode(Boolean(activeZone.nilManualMode));
        setAddressFullCoverageConfirmed(Boolean(activeZone.addressFullCoverageConfirmed));
        // Stato UI transitorio del PV precedente: mai portarlo nel nuovo.
        setPendingNilPreselectName(null);
        setAddressSearchError("");
        setLocalZoneId(data.activeZoneId);
      }
      if (activeZone.activeMapLayers) {
        setActiveMapLayers(activeZone.activeMapLayers);
      }

      // Stato top-level di lavoro = SOLO il PV attivo (stesso percorso di
      // switch / elimina / aggiungi: activatePointOfSale).
      setData(prev => prev.activeZoneId === activeZone.id ? ({
        ...activatePointOfSale(prev, activeZone.id, { resolveCity: () => resolvedCity }),
        radiusSelectionConfirmed: inferredRadiusConfirmed
      }) : prev);
    }
  }, [data.activeZoneId, data.campaignZones]);

  // Reciprocally update data.campaignZones when local states change
  useEffect(() => {
    if (!data.activeZoneId || !data.campaignZones || data.campaignZones.length === 0) return;
    if (localZoneId !== data.activeZoneId) return;
    const zoneOwnerId = data.activeZoneId;
    setData(prev => {
      // Stale queued writes must never transplant PV1's local city/NIL/radius
      // into PV2 if the active point of sale changed after this effect ran.
      if (!prev.campaignZones || prev.activeZoneId !== zoneOwnerId) return prev;
      const zoneIndex = prev.campaignZones.findIndex(z => z.id === zoneOwnerId);
      if (zoneIndex === -1) return prev;
      const currentZone = prev.campaignZones[zoneIndex];
      const confirmedCityName = searchMode === "municipality" && selectedMunicipalityDisplayLabel ? selectedMunicipalityDisplayLabel : city?.label || city?.name || currentZone.cityName || "";
      const changed = currentZone.cityName !== confirmedCityName || JSON.stringify(currentZone.city) !== JSON.stringify(city) || JSON.stringify(currentZone.selectedComuni) !== JSON.stringify(selectedComuni) || JSON.stringify(currentZone.selectedMunicipalities) !== JSON.stringify(selectedMunicipalitySummary) || Number(currentZone.radiusKm ?? currentZone.radius) !== Number(radiusKm) || JSON.stringify(currentZone.selected) !== JSON.stringify(selected) || JSON.stringify(currentZone.selectedCaps) !== JSON.stringify(selectedCaps) || JSON.stringify(currentZone.selectedSearchPoint || null) !== JSON.stringify(selectedSearchPoint || null) || JSON.stringify(currentZone.capDataMap) !== JSON.stringify(capDataMap) || JSON.stringify(currentZone.manualAssignments) !== JSON.stringify(manualAssignments) || currentZone.allocationMode !== allocationMode || currentZone.coverageDecision !== coverageDecision || currentZone.coverageStrategy !== coverageStrategy || currentZone.radiusSelectionConfirmed !== radiusSelectionConfirmed || currentZone.searchMode !== searchMode || JSON.stringify(currentZone.activeMapLayers) !== JSON.stringify(activeMapLayers) || Boolean(currentZone.nilManualMode) !== nilManualMode || Boolean(currentZone.addressFullCoverageConfirmed) !== addressFullCoverageConfirmed;
      if (!changed) return prev;
      const updatedZones = [...prev.campaignZones];
      updatedZones[zoneIndex] = {
        ...currentZone,
        cityName: confirmedCityName,
        city: city,
        selectedComuni: selectedComuni,
        selectedMunicipalities: selectedMunicipalitySummary,
        radius: radiusKm,
        radiusKm: radiusKm,
        selected: selected,
        selectedSearchPoint: selectedSearchPoint,
        selectedCaps: selectedCaps,
        capDataMap: capDataMap,
        manualAssignments: manualAssignments,
        allocationMode: allocationMode,
        coverageDecision: coverageDecision,
        coverageStrategy: coverageStrategy,
        radiusSelectionConfirmed: radiusSelectionConfirmed,
        searchMode: searchMode,
        activeMapLayers: activeMapLayers,
        nilManualMode,
        addressFullCoverageConfirmed
      };
      return {
        ...prev,
        campaignZones: updatedZones,
        cityName: confirmedCityName || prev.cityName || "",
        city: city,
        selectedComuni: selectedComuni,
        selectedMunicipalities: selectedMunicipalitySummary,
        radius: radiusKm,
        radiusKm: radiusKm,
        selectedRadius: radiusKm,
        zones: selected,
        selectedSearchPoint: selectedSearchPoint,
        selectedCaps: selectedCaps,
        capDataMap: capDataMap,
        manualAssignments: manualAssignments,
        allocationMode: allocationMode,
        coverageDecision: coverageDecision,
        coverageStrategy: coverageStrategy,
        radiusSelectionConfirmed: radiusSelectionConfirmed,
        searchMode: searchMode
      };
    });
  }, [city, radiusKm, selected, selectedCaps, selectedSearchPoint, selectedComuni, selectedMunicipalityDisplayLabel, selectedMunicipalitySummary, capDataMap, manualAssignments, allocationMode, coverageDecision, coverageStrategy, radiusSelectionConfirmed, searchMode, activeMapLayers, data.activeZoneId, localZoneId, nilManualMode, addressFullCoverageConfirmed]);
  // Ripristina il punto indirizzo dal contesto persistente della Zona quando
  // manca (es. si arriva da "Comune completo"). Mai reinserire l'indirizzo.
  const restoreSearchPointFromCoverageAddress = () => {
    if (selectedSearchPoint && Number.isFinite(Number(selectedSearchPoint.lat)) && Number.isFinite(Number(selectedSearchPoint.lng))) return selectedSearchPoint;
    if (coverageAddress && Number.isFinite(Number(coverageAddress.lat)) && Number.isFinite(Number(coverageAddress.lng))) {
      const sp = {
        label: coverageAddress.label || (coverageAddress.municipality || "Indirizzo"),
        lat: Number(coverageAddress.lat),
        lng: Number(coverageAddress.lng),
        type: "address",
        parentComune: coverageAddress.municipality || "Milano",
        city: coverageAddress.municipality || "Milano",
      };
      setSelectedSearchPoint(sp);
      return sp;
    }
    return null;
  };

  const switchToRadiusMode = () => {
    userModeRef.current = "address";
    setSearchMode("address");
    setDropOpen(false);
    setAddressSearchError("");
    setNilManualMode(false);
    setComuniPriorityOrder([]);
    const restoredPoint = restoreSearchPointFromCoverageAddress();
    if (!city && (!selectedComuni || selectedComuni.length === 0) && !selectedSearchPoint && !restoredPoint) {
      setSearch("");
      setGeocodeSuggestions([]);
    }
    // Bozza ripristinata con il solo contesto indirizzo (es. cambio servizio
    // dallo Step 1): senza `city` i KPI partono dal punto ma la mappa resta
    // sull'Italia. Si ripristina anche il comune del punto, come
    // selectOperationalPoint.
    if (!city && restoredPoint) {
      const parentCity = resolveStep2City(restoredPoint.parentComune || restoredPoint.city);
      if (parentCity) {
        setCity(parentCity);
        setSelectedComuni(prev => prev && prev.length > 0 ? prev : [parentCity]);
      }
    }
    const nextRad = radius || 3;
    const centerPoint = restoredPoint || selectedSearchPoint || city;
    const shouldConfirmRadius = Boolean(centerPoint && Number.isFinite(Number(centerPoint.lat)) && Number.isFinite(Number(centerPoint.lng)) && Number(nextRad) > 0);
    setRadius(nextRad);
    setSelected([]);
    setCoverageDecision(null);
    setCoverageStrategy(null);
    setPartialCoverageConfirmed(false);
    setRadiusSelectionConfirmed(shouldConfirmRadius);
    setData(prev => {
      const updatedZones = (prev.campaignZones || []).map(zone => {
        if (zone.id === prev.activeZoneId) {
          return {
            ...zone,
            searchMode: "address",
            mode: "radius",
            territoryMode: "radius",
            areaMode: "radius",
            radius: nextRad,
            radiusKm: nextRad,
            selected: [],
            coverageMode: "radius",
            comuniPriorityOrder: [],
            coverageDecision: null,
            coverageStrategy: null,
            radiusSelectionConfirmed: shouldConfirmRadius
          };
        }
        return zone;
      });
      return {
        ...prev,
        searchMode: "address",
        radius: nextRad,
        radiusKm: nextRad,
        selectedRadius: nextRad,
        zones: [],
        comuniPriorityOrder: [],
        coverageDecision: null,
        coverageStrategy: null,
        radiusSelectionConfirmed: shouldConfirmRadius,
        campaignZones: updatedZones
      };
    });
  };
  const switchToComuneMode = () => {
    userModeRef.current = "municipality";
    setSearchMode("municipality");
    setDropOpen(false);
    // NON azzerare selectedSearchPoint: il contesto indirizzo resta per poter
    // tornare a NIL/Raggio senza reinserirlo. addressFullCoverageConfirmed=true
    // sopprime lo stato "anteprima indirizzo non confermato".
    setNilManualMode(false);
    setComuniPriorityOrder([]);
    setAddressFullCoverageConfirmed(true);
    setRadiusSelectionConfirmed(false);
    setSelected([]);
    setCoverageDecision(null);
    setCoverageStrategy(null);
    setPartialCoverageConfirmed(false);
    setData(prev => {
      const updatedZones = (prev.campaignZones || []).map(zone => {
        if (zone.id === prev.activeZoneId) {
          return {
            ...zone,
            searchMode: "municipality",
            mode: "comune",
            territoryMode: "full_municipality",
            areaMode: "full_municipality",
            radius: null,
            radiusKm: null,
            selected: [],
            coverageMode: "municipality",
            comuniPriorityOrder: [],
            coverageDecision: null,
            coverageStrategy: null,
            radiusSelectionConfirmed: false
          };
        }
        return zone;
      });
      return {
        ...prev,
        searchMode: "municipality",
        zones: [],
        comuniPriorityOrder: [],
        coverageDecision: null,
        coverageStrategy: null,
        radiusSelectionConfirmed: false,
        campaignZones: updatedZones
      };
    });
  };
  // TICKET — COVERAGE MODE STATE MACHINE: passaggio esplicito a NIL, sempre
  // reversibile. Riusa il contesto indirizzo persistente (coverageAddress);
  // preseleziona la NIL vicina (BRUZZANO) senza rifare la ricerca. Azzera lo
  // stato derivato della modalità precedente (selezione + ordine priorità) per
  // evitare KPI / ranking stale.
  // UX Milano (§3): entra in selezione NIL manuale RESTANDO in modalità Comune —
  // stessa transizione del toggle esistente in Step2ComunePanel
  // (setNilManualMode(v => !v), ramo ON). NON e' switchToNilMode() (quello e'
  // il flusso indirizzo -> NIL, richiede un coverageAddress). Nessuna nuova
  // logica di stato: riusa lo stesso setter.
  const enterNilManualMode = () => {
    // Comune completo seleziona tutte le righe; la scelta manuale NIL deve
    // partire vuota, senza ereditare le 88 NIL come selezione dell'utente.
    if (!nilManualMode) setSelected([]);
    setNilManualMode(true);
  };
  // D2 (2026-11-23): "Scegli NIL" dal comune resta in modalita' Comune ma con
  // NIL a scelta manuale, e salva il PV attivo come zona personalizzata NIL
  // (prima passava da switchToComuneMode e il PV restava "Comune intero").
  const chooseNilManualMode = () => {
    userModeRef.current = "municipality";
    setSearchMode("municipality");
    setDropOpen(false);
    setComuniPriorityOrder([]);
    setAddressFullCoverageConfirmed(false);
    setRadiusSelectionConfirmed(false);
    setSelected([]);
    setCoverageDecision(null);
    setCoverageStrategy(null);
    setPartialCoverageConfirmed(false);
    setPendingNilPreselectName(null);
    setNilManualMode(true);
    setActiveMapLayers(prev => ({ ...prev, nil: true }));
    setData(prev => ({
      ...prev,
      searchMode: "municipality",
      campaignZones: (prev.campaignZones || []).map(z => z.id === prev.activeZoneId ? {
        ...z,
        searchMode: "municipality",
        nilManualMode: true,
        addressFullCoverageConfirmed: false,
        selected: [],
        areaMode: "custom_zone",
        territoryMode: "custom_zone",
        coverageMode: "nil",
        comuniPriorityOrder: [],
        coverageDecision: null,
        coverageStrategy: null
      } : z)
    }));
  };
  const switchToNilMode = () => {
    userModeRef.current = "address";
    setDropOpen(false);
    setAddressSearchError("");
    setSearchMode("address");
    restoreSearchPointFromCoverageAddress();
    setNilManualMode(true);
    setAddressFullCoverageConfirmed(false);
    setRadiusSelectionConfirmed(false);
    setComuniPriorityOrder([]);
    setSelected([]);
    setCoverageDecision(null);
    setCoverageStrategy(null);
    setPartialCoverageConfirmed(false);
    const nilName = coverageAddress?.nearestNilName || null;
    if (nilName) setPendingNilPreselectName(nilName);
    setData(prev => {
      const updatedZones = (prev.campaignZones || []).map(zone => zone.id === prev.activeZoneId ? {
        ...zone,
        searchMode: "address",
        mode: "nil",
        territoryMode: "custom_zone",
        areaMode: "custom_zone",
        coverageMode: "nil",
        selected: [],
        comuniPriorityOrder: [],
        coverageDecision: null,
        coverageStrategy: null,
        radiusSelectionConfirmed: false
      } : zone);
      return {
        ...prev,
        searchMode: "address",
        zones: [],
        comuniPriorityOrder: [],
        coverageDecision: null,
        coverageStrategy: null,
        radiusSelectionConfirmed: false,
        campaignZones: updatedZones
      };
    });
  };
  const switchToCapMode = () => {
    userModeRef.current = "cap";
    setSearchMode("cap");
    setDropOpen(false);
    setSelectedSearchPoint(null);
    setRadiusSelectionConfirmed(false);
    setSelected([]);
    setCoverageDecision(null);
    setCoverageStrategy(null);
    setData(prev => {
      const updatedZones = (prev.campaignZones || []).map(zone => {
        if (zone.id === prev.activeZoneId) {
          return {
            ...zone,
            searchMode: "cap",
            mode: "cap",
            territoryMode: "cap",
            areaMode: "cap",
            selected: [],
            coverageDecision: null,
            coverageStrategy: null,
            radiusSelectionConfirmed: false
          };
        }
        return zone;
      });
      return {
        ...prev,
        searchMode: "cap",
        zones: [],
        coverageDecision: null,
        coverageStrategy: null,
        radiusSelectionConfirmed: false,
        campaignZones: updatedZones
      };
    });
  };
  const updateActiveRadius = nextRadiusKm => {
    setPartialCoverageConfirmed(false);
    setDismissedAdvisoryRadius(null);
    const normalizedRadius = Number(nextRadiusKm);
    setRadiusSelectionConfirmed(Number.isFinite(normalizedRadius) && normalizedRadius > 0);
    setRadius(normalizedRadius);
    setSelected([]);
    setData(prev => {
      const updatedZones = (prev.campaignZones || []).map(zone => zone.id === prev.activeZoneId ? {
        ...zone,
        radius: normalizedRadius,
        radiusKm: normalizedRadius,
        selected: [],
        searchMode: "address",
        mode: "radius",
        territoryMode: "radius",
        areaMode: "radius",
        coverageDecision: null,
        coverageStrategy: null,
        radiusSelectionConfirmed: Number.isFinite(normalizedRadius) && normalizedRadius > 0
      } : zone);
      return {
        ...prev,
        radius: normalizedRadius,
        radiusKm: normalizedRadius,
        selectedRadius: normalizedRadius,
        zones: [],
        searchMode: "address",
        coverageDecision: null,
        coverageStrategy: null,
        radiusSelectionConfirmed: Number.isFinite(normalizedRadius) && normalizedRadius > 0,
        campaignZones: updatedZones
      };
    });
  };
  const resetActiveZone = () => {
    setSearch("");
    setCity(null);
    setSelectedComuni([]);
    setSelectedSearchPoint(null);
    setAddressFullCoverageConfirmed(false);
    setRadiusSelectionConfirmed(false);
    setPendingAddMunicipality(false);
    setRadius(3);
    setSelected([]);
    setSelectedCaps([]);
    setCapDataMap({});
    setManualAssignments({});
    setGeocodeSuggestions([]);
    setCapSuggestions([]);
    setDropOpen(false);
    setSearchMode("municipality");
    setNilManualMode(false);
    setCoverageDecision(null);
    setCoverageStrategy(null);
    setPartialCoverageConfirmed(false);
    setData(prev => {
      const updatedZones = (prev.campaignZones || []).map(zone => zone.id === prev.activeZoneId ? {
        ...zone,
        city: null,
        selectedComuni: [],
        cityName: "",
        radius: null,
        radiusKm: null,
        selected: [],
        selectedCaps: [],
        capDataMap: {},
        manualAssignments: {},
        coverageDecision: null,
        coverageStrategy: null,
        radiusSelectionConfirmed: false,
        searchMode: "municipality",
        nilManualMode: false,
        selectedSearchPoint: null,
        addressFullCoverageConfirmed: false,
        // Oss. 3 (collaudo 2026-11-23): azzera anche l indirizzo di copertura,
        // altrimenti il pannello Copertura mostrava ancora NIL e "Raggio da"
        // della zona precedente. null esplicito = PV senza indirizzo.
        coverage: { ...(zone.coverage || {}), address: null }
      } : zone);
      return {
        ...prev,
        coverage: { ...(prev.coverage || {}), address: null },
        searchedLocation: "",
        comune: "",
        cityName: "",
        city: null,
        selectedComuni: [],
        radius: 3,
        radiusKm: 3,
        selectedRadius: 3,
        zones: [],
        selectedZones: [],
        selectedCaps: [],
        capDataMap: {},
        manualAssignments: {},
        coverageDecision: null,
        coverageStrategy: null,
        radiusSelectionConfirmed: false,
        searchMode: "municipality",
        nilManualMode: false,
        selectedSearchPoint: null,
        addressFullCoverageConfirmed: false,
        campaignZones: updatedZones
      };
    });
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.delete("comune");
      url.searchParams.delete("municipality");
      url.searchParams.set("step", "2");
      const qs = url.searchParams.toString();
      window.history.replaceState(null, "", qs ? `${url.pathname}?${qs}` : url.pathname);
    }
  };
  const handleDuplicateZone = (zoneToClone, e) => {
    if (e) e.stopPropagation();
    const newId = "zone_" + Date.now();
    const clonedZone = {
      ...zoneToClone,
      id: newId,
      zone_label: `${zoneToClone.zone_label} (Copia)`
    };
    setData(prev => ({
      ...prev,
      campaignZones: [...prev.campaignZones, clonedZone],
      activeZoneId: newId
    }));
  };
  const handleDeleteZone = (zoneId, e) => {
    if (e) e.stopPropagation();
    if (data.campaignZones.length <= 1) return;
    ++milanoSelectionRevisionRef.current;
    setData(prev => deleteAndActivatePointOfSale(prev, zoneId, { resolveCity: resolveCampaignZoneCity }) || prev);
  };
  const handleMoveZone = (idx, direction, e) => {
    if (e) e.stopPropagation();
    if (direction === 'up' && idx === 0) return;
    if (direction === 'down' && idx === data.campaignZones.length - 1) return;
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    setData(prev => {
      const newZones = [...prev.campaignZones];
      const temp = newZones[idx];
      newZones[idx] = newZones[targetIdx];
      newZones[targetIdx] = temp;
      return {
        ...prev,
        campaignZones: newZones
      };
    });
  };
  const handleAddZone = () => {
    ++milanoSelectionRevisionRef.current;
    const newId = "zone_" + Date.now();
    const nextSvc = svcType || data.type || "d2d";
    const startQty = resolveNewZoneStartingQuantity(data);
    const newZone = {
      id: newId,
      zone_label: `Zona ${(data.campaignZones || []).length + 1}`,
      store_name: "",
      service_type: nextSvc,
      service_variant: data.flyerFormat || "a5",
      assigned_flyers: startQty,
      assigned_budget: zoneBudget(nextSvc, startQty, data),
      coverage_percent: 100,
      recommended_flyers: startQty,
      availableFlyers: startQty,
      finalFlyers: startQty,
      searchMode: "municipality",
      city: null,
      selectedComuni: [],
      cityName: "",
      radius: 3,
      selected: [],
      selectedCaps: [],
      capDataMap: {},
      manualAssignments: {},
      allocationMode: "auto",
      startDate: data.startDate || "",
      endDate: data.endDate || "",
      activeMapLayers: defaultLayerState(nextSvc),
      // PV nuovo = nessun indirizzo: mai quello di un altro punto vendita.
      coverage: { address: null }
    };
    setData(prev => activatePointOfSale({
      ...prev,
      campaignZones: [...prev.campaignZones, newZone]
    }, newId));
  };
  const updateZoneField = (zoneId, field, val) => {
    setData(prev => {
      if (!prev.campaignZones) return prev;
      const updated = prev.campaignZones.map(z => {
        if (z.id !== zoneId) return z;
        const newZ = {
          ...z,
          [field]: val
        };
        if (field === "assigned_flyers" || field === "service_type") {
          const qty = parseInt(newZ.assigned_flyers || 0);
          const svc = newZ.service_type || "d2d";
          newZ.assigned_budget = zoneBudget(svc, qty, data);
        }
        return newZ;
      });
      if (prev.activeZoneId === zoneId) {
        const activeZ = updated.find(z => z.id === zoneId);
        const zSvc = activeZ.service_type || "d2d";
        return {
          ...prev,
          campaignZones: updated,
          qty: activeZ.assigned_flyers,
          flyerQuantity: activeZ.assigned_flyers,
          flyerQuantityFromStep1: activeZ.assigned_flyers,
          selectedService: zSvc,
          activeService: zSvc,
          type: zSvc,
          flyerFormat: activeZ.service_variant || "a5"
        };
      }
      return {
        ...prev,
        campaignZones: updated
      };
    });
  };
  const hasMilanoTerritory = useMemo(() => checkMilanoTerritory({
    city,
    selectedComuni,
    selectedSearchPoint,
    searchMode
  }), [city, selectedComuni, selectedSearchPoint, searchMode]);
  const selectedMunicipality = useMemo(() => {
    if (searchMode === "cap") return null;
    if (isResidentialStep2 && hasMilanoTerritory) return "Milano";
    const raw = city?.comune || city?.name || city?.label || selectedComuni?.[0]?.comune || selectedComuni?.[0]?.name || selectedComuni?.[0]?.label || null;
    // REGRESSION analisi Comune: dopo il refactor autocomplete alcuni result
    // portano il nome col suffisso provincia ("Cormano (MI)"): il backend
    // analysis-istat lo tollera ma la normalizzazione ISTAT e' piu' affidabile
    // sul nome puro. Rimuovi un eventuale " (XX)" finale, mai altro.
    return typeof raw === "string" ? (raw.replace(/\s*\([A-Za-z]{2}\)\s*$/, "").trim() || raw) : raw;
  }, [searchMode, city?.comune, city?.label, city?.name, selectedComuni, isResidentialStep2, hasMilanoTerritory]);
  const requestedAnalysisLevel = useMemo(() => isResidentialStep2 && hasMilanoTerritory ? "nil" : "comune", [isResidentialStep2, hasMilanoTerritory]);
  const analysisScope = useMemo(() => data.activeZoneId || "zone", [data.activeZoneId]);
  // Fix effective radius
  const numericRadiusKm = Number(rawRadiusKm) || 3;
  // Raggio tecnico di QUERY al backend (punto+raggio): mai null/0, anche in
  // modalità Comune — il backend non capisce "comune intero", solo punto+
  // raggio. Allargato per sweepare abbastanza comuni_breakdown/nil_breakdown
  // dal centroide del comune scelto (soglia più ampia con più comuni scelti
  // manualmente). Diverso da `radiusKm` (sopra), che è solo per la UI e resta
  // null in modalità Comune perché lì non va mostrato alcun raggio.
  const effectiveRadiusKm = isComuneMode ? selectedComuni && selectedComuni.length > 1 ? Math.max(25, numericRadiusKm)
  // Milano comune completo (analisi NIL): il clamp 3-8km sweepava solo le
  // NIL intorno al centroide (di fatto DUOMO e poco altro) — servono ~15km
  // dal centroide per coprire l'intero territorio comunale e recuperare
  // tutte le NIL dal nil_breakdown.
  : requestedAnalysisLevel === "nil" ? Math.max(15, numericRadiusKm) : Math.min(Math.max(numericRadiusKm, 3), 8) : numericRadiusKm;
  debugStep2Log("[STEP2_EFFECTIVE_RADIUS]", {
    searchMode,
    radiusKm,
    effectiveRadiusKm
  });

  // Centro delle query backend/GIS: in Raggio col punto cercato usa il punto
  // (via/NIL), altrimenti il centroide comune — stessa priorità di radiusCenter.
  // Quantizzato a 6 decimali (~0.1 m): il centroide comune puo' arrivare con
  // micro-variazioni al 7°+ decimale a render diversi (ricalcoli float,
  // re-geocoding, interazioni mappa). Non quantizzarlo faceva ripartire il
  // debounce di useServiceAnalysis all'infinito (apiPending perenne) e
  // spammava [STEP2_ANALYSIS_GATE].
  const round6 = v => (Number.isFinite(Number(v)) ? Math.round(Number(v) * 1e6) / 1e6 : null);
  const queryCenterLat = round6(isRadiusMode && hasSearchPoint ? radiusCenter.lat : city?.lat);
  const queryCenterLng = round6(isRadiusMode && hasSearchPoint ? radiusCenter.lng : city?.lng);
  const computedSelectionScope = useMemo(() => {
    if (searchMode === "cap") return "cap";
    if (isComuneMode && selectedComuni && selectedComuni.length > 1) return "multi";
    if (isComuneMode || searchMode === "municipality") return "municipality";
    if (selectedSearchPoint && radiusCenterSource === "address") return "address";
    return "radius";
  }, [searchMode, isComuneMode, selectedComuni, selectedSearchPoint, radiusCenterSource]);
  const selectedMunicipalityCodes = useMemo(() => {
    if (computedSelectionScope !== "multi" && computedSelectionScope !== "municipality") return null;
    const sourceList = Array.isArray(selectedComuni) && selectedComuni.length > 0 ? selectedComuni : city ? [city] : [];
    const codes = sourceList.map(item => {
      const explicit = String(item.municipality_code || item.municipalityCode || item.istat_code || item.comune_code || "").trim();
      if (/^\d{6}$/.test(explicit)) return explicit;
      if (computedSelectionScope === "multi" && isResidentialStep2) {
        const name = normalizeMunicipalityName(item.comune || item.name || item.label);
        const matches = municipalityDensityLombardia.filter(([, label]) => normalizeMunicipalityName(label) === name);
        // Mai scegliere un codice ambiguo.
        if (matches.length === 1) return matches[0][0];
      }
      return item.label === "Milano" || item.name === "Milano" ? "015146" : null;
    }).filter(Boolean);
    // Lista codici parziale (2026-11-14): la ricerca comuni non restituisce il
    // codice ISTAT, quindi con Milano + altri comuni partiva solo "015146" e il
    // backend restituiva soltanto Milano, perdendo gli altri comuni in quantita'
    // e prezzo. I codici si passano solo se li hanno TUTTI i comuni selezionati;
    // altrimenti nessun filtro per codice (il frontend filtra per nome).
    if (codes.length > 0 && codes.length === sourceList.length) return Array.from(new Set(codes)).sort().join(",");
    return null;
  }, [computedSelectionScope, selectedComuni, city, isResidentialStep2]);
  const savedDistributionTargets = Array.isArray(data.distributionTargets) ? data.distributionTargets.filter(Boolean) : [];
  const shouldMigrateLegacyAllTarget = savedDistributionTargets.includes("all") && Boolean(data.activityType);
  const distributionTargetSelection = shouldMigrateLegacyAllTarget ? [data.activityType] : savedDistributionTargets.length > 0 ? savedDistributionTargets : [data.activityType].filter(Boolean);
  // Solo la richiesta demografica D2D usa il raggio adattivo. POI, settori,
  // civici, trasporti e raggio scelto dall'utente conservano i valori precedenti.
  const territorialAnalysisRadiusKm = resolveMultiComuneAnalysisRadius({
    enabled: isResidentialStep2 && computedSelectionScope === "multi",
    baseRadiusKm: effectiveRadiusKm,
    center: city,
    municipalities: selectedMunicipalityItems,
  });
  const analysisParams = useMemo(() => ({
    lat: queryCenterLat,
    lng: queryCenterLng,
    radiusKm: territorialAnalysisRadiusKm,
    serviceType: svcType,
    municipality: selectedMunicipality,
    analysisLevel: requestedAnalysisLevel,
    quantity: quantityForAnalysis,
    scope: analysisScope,
    selectionScope: computedSelectionScope,
    selectedMunicipalityCodes: selectedMunicipalityCodes,
    targetSelection: distributionTargetSelection
  }), [queryCenterLat, queryCenterLng, territorialAnalysisRadiusKm, svcType, selectedMunicipality, requestedAnalysisLevel, quantityForAnalysis, analysisScope, computedSelectionScope, selectedMunicipalityCodes, distributionTargetSelection]);
  const {
    data: rawApiData,
    dataKey: analysisDataKey,
    fetchKey: analysisFetchKey,
    loading: apiLoading,
    error: apiError,
    pending: apiPending,
    isRetrying: apiIsRetrying,
    status: analysisStatus,
    refetch: refetchServiceAnalysis
  } = useServiceAnalysis(analysisParams.lat, analysisParams.lng, analysisParams.radiusKm, analysisParams.serviceType, analysisParams.municipality, analysisParams.quantity, analysisParams.scope, analysisParams.analysisLevel, analysisParams.selectionScope, analysisParams.selectedMunicipalityCodes, analysisParams.targetSelection);
  // ISOLAMENTO PV — proprietario dell'analisi. Dopo switch / elimina /
  // aggiungi / rimontaggio `rawApiData` appartiene ancora al territorio
  // precedente (altro PV): finche' il PV attivo non adotta una risposta della
  // SUA richiesta, nessun dato territoriale e' suo -> niente auto-selezione,
  // allocazione, quantita' o readiness scritte con dati altrui. Con un solo PV
  // che non cambia, il proprietario non cambia: comportamento invariato.
  // Proprietario = { zoneId, dataKey }: legato al PV E all'identita' del dato.
  const [analysisOwner, setAnalysisOwner] = useState(null);
  const [analysisArmedZoneId, setAnalysisArmedZoneId] = useState(null);
  const analysisOwnershipInput = { localZoneId, activeZoneId: data.activeZoneId, armedZoneId: analysisArmedZoneId, fetchKey: analysisFetchKey, dataKey: analysisDataKey, loading: apiLoading };
  useEffect(() => {
    // Un ciclo di render dopo l'idratazione del PV (gli effetti a valle
    // dell'idratazione si assestano) prima di poter adottare l'analisi.
    if (localZoneId !== data.activeZoneId) {
      if (analysisArmedZoneId !== null) setAnalysisArmedZoneId(null);
      return;
    }
    if (analysisArmedZoneId !== data.activeZoneId) {
      setAnalysisArmedZoneId(data.activeZoneId);
      return;
    }
    const next = nextZoneAnalysisOwner(analysisOwner, analysisOwnershipInput);
    if (next !== analysisOwner && (next?.zoneId !== analysisOwner?.zoneId || next?.dataKey !== analysisOwner?.dataKey)) setAnalysisOwner(next);
  }, [localZoneId, data.activeZoneId, analysisArmedZoneId, analysisOwner, analysisFetchKey, analysisDataKey, apiLoading]); // eslint-disable-line react-hooks/exhaustive-deps
  const analysisOwnedByActiveZone = Boolean(data.activeZoneId) && analysisOwner?.zoneId === data.activeZoneId && localZoneId === data.activeZoneId;
  // Dato usabile solo se e' del PV attivo (adottato o risposta alla sua
  // richiesta corrente): mai il residuo di un altro PV, nemmeno per un PV
  // appena aggiunto che riceve ora il suo primo territorio.
  const apiData = isZoneAnalysisDataUsable({ owner: analysisOwner, ...analysisOwnershipInput }) ? rawApiData : null;
  const omiInfo = apiData?.metadata?.omi ?? null;
  // Richiesta analysis-istat/POI "conclusa" per i parametri correnti: c'e' un
  // esito (dati o errore) e non e' in corso ne' in debounce. Finche' e' false
  // la UI territoriale NON deve dichiarare "Dato non disponibile".
  const apiRequestFired = Boolean(apiData) || Boolean(apiError);
  const apiRequestSettled = !apiLoading && !apiPending;
  const poiCenterLat = round6(
    hasSearchPoint ? selectedSearchPoint.lat
    : isRadiusMode && radiusCenter ? radiusCenter.lat
    : city?.lat
  );
  const poiCenterLng = round6(
    hasSearchPoint ? selectedSearchPoint.lng
    : isRadiusMode && radiusCenter ? radiusCenter.lng
    : city?.lng
  );
  const poiEffectiveRadiusKm = isRadiusMode
    ? (Number(radiusKm) || Number(radius) || 3)
    : hasSearchPoint
      ? 2.5
      : effectiveRadiusKm;
  // Raggio della SOLA richiesta POI: senza un settore specifico il raggio
  // tecnico di analisi (15 km Milano NIL, 25 km multi-comune) viene limitato
  // a 6 km, altrimenti la query con tutte le categorie va in timeout. Nessun
  // altro valore cambia (useSectors e analisi usano i raggi di sempre).
  const poiQueryRadiusKm = resolvePoiQueryRadiusKm({
    poiRadiusKm: poiEffectiveRadiusKm,
    usesTechnicalAnalysisRadius: !isRadiusMode && !hasSearchPoint,
    serviceType: svcType,
    targetSelection: distributionTargetSelection,
  });
  const {
    sectors,
    loading: sectorsLoading
  } = useSectors(poiCenterLat, poiCenterLng, poiEffectiveRadiusKm, svcType);
  const selectedTerritoryPoiScope = useMemo(() => {
    if (!isResidentialStep2 || !nilManualMode || !apiData || apiData.error) return null;
    const availableRows = apiToZones(apiData, city, requestedAnalysisLevel, svcType, effectiveRadiusKm) || [];
    const activeRows = availableRows.filter(row => selected.includes(row.id));
    const rows = data.campaignZones?.length > 1
      ? buildCampaignMapOverlays(data.campaignZones, data.activeZoneId, activeRows, availableRows)
      : activeRows;
    return resolveTerritoryPoiScope(rows);
  }, [isResidentialStep2, nilManualMode, apiData, city, requestedAnalysisLevel, svcType, effectiveRadiusKm, selected, data.campaignZones, data.activeZoneId]);
  // NIL selections define the display POI search area, not the last searched address.
  const usesSelectedTerritoryPois = isResidentialStep2 && nilManualMode && selected.length > 0;
  const displayPoiLat = usesSelectedTerritoryPois ? selectedTerritoryPoiScope?.lat ?? null : poiCenterLat;
  const displayPoiLng = usesSelectedTerritoryPois ? selectedTerritoryPoiScope?.lng ?? null : poiCenterLng;
  // The circle around the selected NILs can exceed the no-sector POI cap
  // (distant NILs, other PV overlays): apply the same 6 km rule as the analysis radius.
  const selectedTerritoryPoiRadiusKm = selectedTerritoryPoiScope?.radiusKm != null
    ? resolvePoiQueryRadiusKm({
      poiRadiusKm: selectedTerritoryPoiScope.radiusKm,
      usesTechnicalAnalysisRadius: true,
      serviceType: svcType,
      targetSelection: distributionTargetSelection,
    })
    : null;
  const displayPoiRadius = usesSelectedTerritoryPois ? selectedTerritoryPoiRadiusKm : poiQueryRadiusKm;
  // Il settore Step1 (data.activityType/businessSector) filtra i marker POI
  // mostrati sulla mappa per tutti i servizi, incluso D2D: la mappa D2D non
  // assegna cassette/promoter sui POI (quello resta un contesto di campagna),
  // ma i marker visibili devono comunque restare coerenti col settore scelto
  // invece di mostrare categorie estranee.
  const {
    pois: fetchedPois,
    loading: poiLoading,
    error: poiError,
    retry: retryPoi,
    stale: poiStale,
    fetchedAt: poiFetchedAt,
    sourceLabel: poiSourceLabel
  } = usePoi(displayPoiLat, displayPoiLng, displayPoiRadius, svcType, distributionTargetSelection);
  // POI mostrati dall'ultimo dato verificato (Overpass non ha risposto): la
  // mappa lo dichiara con l'eta' del dato, non li presenta come aggiornati.
  const poiStaleAge = !poiLoading && !poiError && poiStale ? describePoiAge(poiFetchedAt) || "data non nota" : null;
  const backendPois = useMemo(() => {
    if (!['d2d', 'h2h', 'b2b'].includes(svcType)) return [];
    const arr = apiData?.metadata?.nearby_activities;
    if (!Array.isArray(arr) || arr.length === 0) return [];
    return arr.map((a, idx) => ({
      id: `backend_poi_${idx}`,
      lat: Number(a.lat ?? 0),
      lng: Number(a.lng ?? 0),
      name: a.name || a.category || 'POI',
      category: a.category || 'Altro',
      color: '#7B9EC5',
      priority: 5,
      address: a.address || a.vicinity || null,
      source: a.source || 'Analisi territoriale collegata',
      dataCompleteness: a.name && (a.address || a.vicinity) ? 'name_address' : a.name ? 'name_only' : 'category_only'
    })).filter(p => Number.isFinite(p.lat) && p.lat !== 0 && Number.isFinite(p.lng) && p.lng !== 0);
  }, [svcType, apiData]);
  const pois = useMemo(() => {
    if (poiLoading) return [];
    const liveMatches = filterPoisForCampaignTarget(fetchedPois, distributionTargetSelection, data.activityNote);
    const backendMatches = filterPoisForCampaignTarget(backendPois, distributionTargetSelection, data.activityNote);
    const seenNames = new Set();
    const seenCoordinates = new Set();
    const result = [...liveMatches, ...backendMatches].filter(poi => {
      const normalizedName = normalizeTerritoryName(poi?.name || "");
      const normalizedCategory = normalizeTerritoryName(poi?.category || "");
      const hasSpecificName = normalizedName && normalizedName !== normalizedCategory;
      if (isBusinessStep2 && !hasSpecificName) return false;
      const coordinateKey = Number.isFinite(Number(poi?.lat)) && Number.isFinite(Number(poi?.lng)) ? `${Number(poi.lat).toFixed(4)},${Number(poi.lng).toFixed(4)},${normalizedCategory}` : "";
      if (hasSpecificName && seenNames.has(normalizedName) || coordinateKey && seenCoordinates.has(coordinateKey)) return false;
      if (hasSpecificName) seenNames.add(normalizedName);
      if (coordinateKey) seenCoordinates.add(coordinateKey);
      return true;
    });
    try {
      if (import.meta.env?.DEV) {
        console.debug('[Step2 POI_DIAGNOSTICS]', {
          targets: distributionTargetSelection,
          fetchedLive: fetchedPois?.length || 0,
          liveMatched: liveMatches.length,
          finalRendered: result.length,
        });
      }
    } catch {}
    return result;
  }, [poiLoading, fetchedPois, backendPois, distributionTargetSelection.join("|"), data.activityNote, isBusinessStep2]);
  // Solo per D2D: h2h/b2b hanno gia' un proprio messaggio dedicato nel
  // pannello attivita' quando la selezione filtrata risulta vuota. Il layer
  // POI sulla mappa D2D non ha un pannello equivalente, quindi qui evitiamo
  // di lasciare la mappa silenziosa (che sembrerebbe un errore) quando un
  // settore reale e' selezionato ma non produce risultati nell'area.
  //
  // "Zero risultati" e "richiesta fallita" NON sono la stessa cosa: usePoi
  // azzera `fetchedPois`/`pois` anche quando Overpass va in errore/timeout su
  // entrambi gli endpoint, quindi `pois.length === 0` da solo non basta a
  // dire "nessuna attivita' nella zona" — va sempre incrociato con `poiError`
  // (unica fonte di verita' sull'esito della richiesta, nessun sistema
  // parallelo). Un errore mostra un messaggio distinto con retry mirato.
  const poiSectorSelectionLabel = distributionTargetSelection.length > 0 && !distributionTargetSelection.includes("all")
    ? distributionTargetSelection.map(target => ACTIVITY_TARGET_LABELS[target] || target).join(", ")
    : null;
  const poiEmptySectorLabel = svcType === "d2d" && !poiLoading && !poiError && city && pois.length === 0 && poiSectorSelectionLabel
    ? poiSectorSelectionLabel
    : null;
  const poiFetchFailed = svcType === "d2d" && !poiLoading && Boolean(poiError) && Boolean(city);
  // Generico (H2H/Business, ticket "H2H POI resilient"): stessa distinzione
  // "zero risultati" vs "richiesta fallita" del ramo D2D sopra, ma per il
  // pannello attivita' (Step2PoiAssignmentPanel) invece della mappa. Senza
  // svcType==="d2d": qui serve proprio per h2h/b2b, che non hanno il banner
  // dedicato sulla mappa. Il server serve stale-cache quando disponibile
  // (poi-search index.ts), quindi poiError e' vero solo quando NESSUN dato,
  // fresco o in cache, era disponibile.
  const poiRequestFailed = !poiLoading && Boolean(poiError) && Boolean(city);
  const [poiListSearch, setPoiListSearch] = useState("");
  const [businessPoiFilter, setBusinessPoiFilter] = useState("all");
  const [h2hPoiFilter, setH2hPoiFilter] = useState("all");
  const [poiAssignments, setPoiAssignments] = useState(() => data.poiAssignments || {});
  const [focusedPoiId, setFocusedPoiId] = useState(null);
  const [focusedPoiNonce, setFocusedPoiNonce] = useState(0);
  const focusPoiRow = useCallback(poiId => {
    setFocusedPoiId(poiId);
    setFocusedPoiNonce(n => n + 1);
  }, []);
  const BUSINESS_POI_CATEGORY_TERMS = {
    shops: ["negozio", "retail", "shop"],
    food: ["ristor", "bar", "cafe", "food"],
    offices: ["ufficio", "azienda", "profession"],
    health: ["farmac", "medic", "clinic", "dent"],
    automotive: ["auto", "officina", "concession"],
    industry: ["industrial", "capannone", "warehouse"],
    other: []
  };
  const H2H_POI_CATEGORY_TERMS = {
    scuole: ["scuola"],
    universita: ["universita"],
    palestre: ["palestra", "centro sportivo"],
    stazioni: ["stazione", "metro"],
    commerciale: ["centro comm", "supermercato", "bar", "ristorante", "parrucchiere", "centro estetico", "farmacia", "clinica", "mercato"],
    altro: []
  };
  const h2hPoiCategoryCounts = useMemo(() => {
    if (!isMovementStep2) return {};
    const counts = {};
    const knownTerms = Object.entries(H2H_POI_CATEGORY_TERMS).filter(([key]) => key !== "altro").flatMap(([, terms]) => terms);
    pois.forEach(poi => {
      const haystack = normalizeTerritoryName(`${poi.name || ""} ${poi.category || ""}`);
      const bucket = Object.entries(H2H_POI_CATEGORY_TERMS).find(([key, terms]) => key !== "altro" && terms.some(term => haystack.includes(term)));
      const key = bucket ? bucket[0] : knownTerms.some(term => haystack.includes(term)) ? null : "altro";
      if (key) counts[key] = (counts[key] || 0) + 1;
    });
    return counts;
  }, [pois, isMovementStep2]);
  const businessPoiCategoryCounts = useMemo(() => {
    if (!isBusinessStep2) return {};
    const counts = {};
    const knownTerms = Object.entries(BUSINESS_POI_CATEGORY_TERMS).filter(([key]) => key !== "other").flatMap(([, terms]) => terms);
    pois.forEach(poi => {
      const haystack = normalizeTerritoryName(`${poi.name || ""} ${poi.category || ""} ${poi.address || ""}`);
      const bucket = Object.entries(BUSINESS_POI_CATEGORY_TERMS).find(([key, terms]) => key !== "other" && terms.some(term => haystack.includes(term)));
      const key = bucket ? bucket[0] : knownTerms.some(term => haystack.includes(term)) ? null : "other";
      if (key) counts[key] = (counts[key] || 0) + 1;
    });
    return counts;
  }, [pois, isBusinessStep2]);
  const poiComuneResolver = useMemo(() => {
    const boundaries = Array.isArray(municipalityBoundary) ? municipalityBoundary.filter(b => b?.geometry) : municipalityBoundary?.geometry ? [municipalityBoundary] : [];
    const singleComuneLabel = isComuneMode && (city?.label || city?.name) || (boundaries.length === 1 ? boundaries[0]?.name : null) || null;
    return poi => {
      if (boundaries.length > 0 && poi?.lat != null && poi?.lng != null && Number.isFinite(Number(poi.lat)) && Number.isFinite(Number(poi.lng))) {
        const match = boundaries.find(b => geoJsonContainsPoint(b.geometry, Number(poi.lat), Number(poi.lng)));
        if (match?.name) return match.name;
        // Never label a point outside the actual polygon with the selected
        // town merely because the Overpass radius/bbox also returned it.
        if (isBusinessStep2) return "Fuori dal comune selezionato";
      }
      return isBusinessStep2 ? null : singleComuneLabel;
    };
  }, [municipalityBoundary, isComuneMode, city, isBusinessStep2]);
  const visiblePoisForAssignment = useMemo(() => {
    const query = normalizeTerritoryName(poiListSearch);
    return pois.filter(poi => {
      const haystack = normalizeTerritoryName(`${poi.name || ""} ${poi.category || ""} ${poi.address || ""}`);
      if (query && !haystack.includes(query)) return false;
      if (isBusinessStep2 && businessPoiFilter !== "all") {
        if (businessPoiFilter === "selected") return Boolean(poiAssignments[poi.id]);
        if (businessPoiFilter === "priority") return Number(poi.priority || 0) >= 8;
        if (businessPoiFilter === "other") {
          const knownTerms = Object.entries(BUSINESS_POI_CATEGORY_TERMS).filter(([key]) => key !== "other").flatMap(([, terms]) => terms);
          return !knownTerms.some(term => haystack.includes(term));
        }
        return (BUSINESS_POI_CATEGORY_TERMS[businessPoiFilter] || []).some(term => haystack.includes(term));
      }
      if (isMovementStep2 && h2hPoiFilter !== "all") {
        if (h2hPoiFilter === "altro") {
          const knownTerms = Object.entries(H2H_POI_CATEGORY_TERMS).filter(([key]) => key !== "altro").flatMap(([, terms]) => terms);
          return !knownTerms.some(term => haystack.includes(term));
        }
        return (H2H_POI_CATEGORY_TERMS[h2hPoiFilter] || []).some(term => haystack.includes(term));
      }
      return true;
    });
  }, [pois, poiListSearch, isBusinessStep2, businessPoiFilter, isMovementStep2, h2hPoiFilter, poiAssignments]);
  const [operatorCountForPoiAssignment, setOperatorCountForPoiAssignment] = useState(() => Math.max(1, Number(data.promoterCount || data.businessOperatorCount || 1)));
  const [operatorSchedules, setOperatorSchedules] = useState(() => buildPromoterAssignments(data, Math.max(1, Number(data.promoterCount || data.businessOperatorCount || 1))));
  const selectedOperationalPois = useMemo(() => pois.filter(poi => poiAssignments[poi.id]).map(poi => {
    const assignment = poiAssignments[poi.id] || {};
    const operatorNumber = assignment.operatorNumber ? Number(assignment.operatorNumber) : null;
    const schedule = operatorNumber ? operatorSchedules[Math.max(0, operatorNumber - 1)] : null;
    return {
      ...poi,
      operatorNumber: isBusinessStep2 ? operatorNumber : Number(operatorNumber || 1),
      copies: isBusinessStep2 ? getBusinessCopiesForPoi(poi, data, assignment) : Math.max(1, Number(assignment.copies || 1)),
      timeSlot: schedule?.timeSlot || (isBusinessStep2 ? null : data.timeSlot || null),
      serviceDurationHours: schedule?.serviceDurationHours ? Number(schedule.serviceDurationHours) : isBusinessStep2 ? null : Number(data.serviceDurationHours || 4)
    };
  }), [pois, poiAssignments, operatorSchedules, data, isBusinessStep2]);
  const businessMaterialPlan = useMemo(() => isBusinessStep2 ? calculateBusinessMaterials(selectedOperationalPois, poiAssignments, data) : null, [isBusinessStep2, selectedOperationalPois, poiAssignments, data]);
  const businessOperationalPlan = useMemo(() => isBusinessStep2 ? calculateBusinessOperationalPlan(selectedOperationalPois.length, data) : null, [isBusinessStep2, selectedOperationalPois.length, data]);
  const togglePoiAssignment = useCallback(poi => {
    setPoiAssignments(current => {
      if (current[poi.id]) {
        const next = {
          ...current
        };
        delete next[poi.id];
        return next;
      }
      if (isBusinessStep2) {
        return {
          ...current,
          [poi.id]: {
            selected: true,
            copies: getBusinessCopiesForPoi(poi, data, null)
          }
        };
      }
      const counts = Array.from({
        length: operatorCountForPoiAssignment
      }, () => 0);
      Object.values(current).forEach(assignment => {
        const idx = Math.max(0, Math.min(counts.length - 1, Number(assignment?.operatorNumber || 1) - 1));
        counts[idx] += 1;
      });
      const leastLoadedIndex = counts.indexOf(Math.min(...counts));
      return {
        ...current,
        [poi.id]: {
          operatorNumber: leastLoadedIndex + 1,
          copies: 1
        }
      };
    });
  }, [operatorCountForPoiAssignment, isBusinessStep2, data]);
  const assignPoiToOperator = useCallback((poiId, operatorNumber) => {
    setPoiAssignments(current => ({
      ...current,
      [poiId]: {
        ...(current[poiId] || {
          copies: 1
        }),
        operatorNumber: Number(operatorNumber)
      }
    }));
  }, []);
  const updatePoiCopies = useCallback((poiId, copies) => {
    setPoiAssignments(current => current[poiId] ? {
      ...current,
      [poiId]: {
        ...current[poiId],
        copies: Math.max(1, Number(copies) || 1)
      }
    } : current);
  }, []);
  const selectAndBalanceAllPois = useCallback(() => {
    const next = {};
    if (isBusinessStep2) {
      const materialLimit = Math.max(0, Number(data.businessMaterialQuantity ?? data.qty ?? 0) || 0);
      const activityLimit = Math.max(0, Number(data.businessTargetCount || 0) || 0);
      let usedMaterials = 0;
      [...pois].sort((a, b) => {
        const addressDelta = Number(Boolean(b.address)) - Number(Boolean(a.address));
        if (addressDelta) return addressDelta;
        const priorityDelta = Number(b.priority || 0) - Number(a.priority || 0);
        if (priorityDelta) return priorityDelta;
        return Number(a.distanceKm ?? Infinity) - Number(b.distanceKm ?? Infinity);
      }).some(poi => {
        if (activityLimit > 0 && Object.keys(next).length >= activityLimit) return true;
        const copies = getBusinessCopiesForPoi(poi, data, null);
        if (materialLimit > 0 && copies != null && usedMaterials + copies > materialLimit) return false;
        if (materialLimit > 0 && copies == null) return true;
        next[poi.id] = {
          selected: true,
          copies
        };
        if (copies != null) usedMaterials += copies;
        return false;
      });
    } else {
      pois.forEach((poi, index) => {
        next[poi.id] = {
          operatorNumber: index % operatorCountForPoiAssignment + 1,
          copies: 1
        };
      });
    }
    setPoiAssignments(next);
  }, [pois, operatorCountForPoiAssignment, isBusinessStep2, data]);
  const rebalanceSelectedPois = useCallback(() => {
    setPoiAssignments(current => {
      const next = {};
      Object.keys(current).filter(poiId => pois.some(poi => poi.id === poiId)).forEach((poiId, index) => {
        next[poiId] = {
          ...current[poiId],
          operatorNumber: index % operatorCountForPoiAssignment + 1
        };
      });
      return next;
    });
  }, [pois, operatorCountForPoiAssignment]);
  const clearPoiAssignments = useCallback(() => setPoiAssignments({}), []);
  const changeOperatorCountInStep2 = useCallback(value => {
    const nextCount = Math.max(1, Math.min(5, Number(value) || 1));
    setOperatorCountForPoiAssignment(nextCount);
    setOperatorSchedules(current => Array.from({
      length: nextCount
    }, (_, index) => current[index] || {
      id: `promoter_${index + 1}`,
      promoterNumber: index + 1,
      timeSlot: data.timeSlot || "",
      serviceDurationHours: Number(data.serviceDurationHours || 4)
    }));
    setPoiAssignments(current => Object.fromEntries(Object.entries(current).map(([poiId, assignment]) => [poiId, {
      ...assignment,
      operatorNumber: Math.min(nextCount, Number(assignment.operatorNumber || 1))
    }])));
    setData(prev => ({
      ...prev,
      promoterCount: nextCount,
      businessOperatorCount: isBusinessStep2 ? nextCount : prev.businessOperatorCount
    }));
  }, [data.timeSlot, data.serviceDurationHours, isBusinessStep2, setData]);
  const updateOperatorScheduleInStep2 = useCallback((index, patch) => {
    setOperatorSchedules(current => current.map((schedule, scheduleIndex) => scheduleIndex === index ? {
      ...schedule,
      ...patch
    } : schedule));
  }, []);
  const {
    transportState,
    loading: transportLoading,
    error: transportError
  } = useTransportStops(queryCenterLat, queryCenterLng, effectiveRadiusKm, svcType);
  // backendPois: POI individuali già estratti dal backend (analysis-poi-search → metadata.nearby_activities).
  // Usati come fallback quando usePoi (Overpass frontend) restituisce array vuoto per H2H/B2B.
  const addressPointParams = useMemo(() => ({
    lat: queryCenterLat,
    lng: queryCenterLng,
    radiusKm: effectiveRadiusKm,
    serviceType: svcType
  }), [queryCenterLat, queryCenterLng, effectiveRadiusKm, svcType]);
  const civiciFetchEnabled = svcType === "d2d" && activeMapLayers?.civici === true && Boolean(city?.lat && city?.lng && effectiveRadiusKm);
  const {
    civiciState,
    loading: civiciLoading
  } = useAddressPoints(addressPointParams.lat, addressPointParams.lng, addressPointParams.radiusKm, addressPointParams.serviceType, civiciFetchEnabled);
  const analysisLoading = apiLoading;
  // POI / civici / transiti = arricchimento OPZIONALE della mappa. Per D2D/
  // residenziale NON devono gatare KPI territoriali, coverage, CTA o skeleton
  // (ticket "POI SEARCH TOO SLOW": Step 2 sembrava lento anche dopo che
  // analysis-istat aveva gia' risposto, perche' poiLoading teneva gisLoading
  // true e faceva scattare gisTimedOut). Per H2H/B2B i POI sono invece dati
  // operativi (punti promoter / consegna) e restano parte del gate.
  const poiIsOperationalData = isBusinessStep2 || isMovementStep2;
  const gisLoading = Boolean(city && (apiLoading || (poiIsOperationalData && (sectorsLoading || poiLoading))));
  // Il timer riguarda solo i POI operativi: l'analisi territoriale ha il proprio
  // stato nel hook, e una risposta lenta non e' un errore.
  const [poiSlowConnection, setPoiSlowConnection] = useState(false);
  const [gisTimedOut, setGisTimedOut] = useState(false);
  const gisSlowConnection = analysisStatus === "slow" || poiSlowConnection;
  const isGisFailed = Boolean(gisTimedOut || (apiError && !apiLoading && !apiPending));
  useEffect(() => {
    setPoiSlowConnection(false);
    setGisTimedOut(false);
    if (!gisLoading || !poiIsOperationalData || apiLoading) return undefined;
    const slowTimerId = window.setTimeout(() => setPoiSlowConnection(true), 5000);
    const timeoutId = window.setTimeout(() => setGisTimedOut(true), 16000);
    return () => {
      window.clearTimeout(slowTimerId);
      window.clearTimeout(timeoutId);
    };
  }, [gisLoading, apiLoading, poiIsOperationalData, data.activeZoneId, city?.lat, city?.lng, radiusKm, svcType]);

  const handleRetryGis = useCallback(() => {
    setPoiSlowConnection(false);
    setGisTimedOut(false);
    if (typeof refetchServiceAnalysis === "function") {
      refetchServiceAnalysis();
    }
  }, [refetchServiceAnalysis]);
  const primaryMunicipalityCode = useMemo(() => apiData?.comuni_breakdown?.[0]?.municipality_code ?? apiData?.comuni_breakdown?.[0]?.comune_code ?? null, [apiData]);
  const demographicsParams = useMemo(() => {
    const lat = Number(city?.lat);
    const lng = Number(city?.lng);
    const canLoadDemographics = Number.isFinite(lat) && Number.isFinite(lng) && primaryMunicipalityCode != null;
    if (!canLoadDemographics) return null;
    return {
      geographyRef: primaryMunicipalityCode,
      year: 2025
    };
  }, [city?.lat, city?.lng, primaryMunicipalityCode]);
  const {
    data: demoData,
    loading: demoLoading,
    error: demoError
  } = useDemographicIndicators(demographicsParams);
  // useTerritorialIndicators era fuori scope (file rimosso) — fallback neutro,
  // la UI già gestisce "Dato non disponibile" quando territorialData è null.
  const territorialData = null;
  const analysisError = apiError;
  const confirmedSources = confirmedSourcesOrFallback(apiData, apiError);
  const confirmedStep2Sources = confirmedSources;
  const dataSourceLabel = src => sourceIsConfirmed(src, confirmedSources) ? normalizeDataSourceLabel(src) : apiError || apiData?.error ? "Dati non disponibili" : "Stima interna";
  const responseBreakdownRows = Array.isArray(apiData?.nil_breakdown) && apiData.nil_breakdown.length ? apiData.nil_breakdown : apiData?.comuni_breakdown || [];
  const responseTerritoryLevel = responseBreakdownRows.find(row => row?.territory_level)?.territory_level;
  const activeAnalysisLevel = apiData?.metadata?.analysis_level || apiData?.values?.analysis_level || responseTerritoryLevel || "comune";
  const isNilAnalysis = isResidentialStep2 && (activeAnalysisLevel === "nil" || activeAnalysisLevel === "mixed");
  const nilUnavailable = isResidentialStep2 && requestedAnalysisLevel === "nil" && apiData?.metadata?.nil_unavailable;
  const territoryPluralLabel = isNilAnalysis ? "Zone NIL" : "Comuni";
  const territorySingularLabel = isNilAnalysis ? "NIL" : "Comune";
  const formatTerritoryCount = count => `${count} ${count === 1 ? territorySingularLabel : territoryPluralLabel}`;
  // areaMode — concetto unico per distinguere cosa rappresentano davvero i
  // numeri mostrati (non solo il tab attivo):
  // - "radius": modalità Raggio, punto+raggio scelto dall'utente.
  // - "custom_zone": SOLO modalità NIL manuale (toggle "NIL / Quartieri" attivo
  //   su Milano): l'utente ha scelto esplicitamente una o più NIL come area.
  // - "full_municipality": modalità Comune, comune intero. Per Milano i numeri
  //   sono l'aggregato di TUTTE le NIL (selZones = tutte le NIL) — l'analisi
  //   NIL è dettaglio, MAI la fonte dell'area principale (niente fallback DUOMO).
  const isNilManualMode = isComuneMode && isNilAnalysis && nilManualMode;
  // Comune Milano "vista principale" (non Raggio, non NIL manuale): qui la
  // lista card NIL va collassata di default dietro un bottone.
  const isMilanoComuneCollapsible = isComuneMode && isNilAnalysis && !nilManualMode && !hasUnconfirmedAddressPoint && !addressSearchError;
  const areaMode = hasUnconfirmedAddressPoint ? "unconfirmed_address" : isRadiusMode ? "radius" : isCapMode ? "cap" : isNilManualMode ? "custom_zone" : "full_municipality";
  const coverageMode = areaMode === "radius" ? "radius" : areaMode === "cap" ? "cap" : areaMode === "custom_zone" ? "nil" : "municipality";
  useEffect(() => {
    if (isStep2DebugEnabled()) {
      debugStep2Log("[AREA_MODE_SWITCH]", {
        activeAreaTab,
        areaMode,
        selectionMode,
        territoryMode,
        selectedComune: selectedComune?.name || selectedComune?.label || null,
        activeZoneId: data.activeZoneId,
        radiusKm,
        selectedZones: data.campaignZones?.map(z => ({
          id: z.id,
          name: z.cityName || z.zone_label || z.name || "",
          mode: z.mode || (z.searchMode === "address" ? "radius" : z.searchMode === "cap" ? "cap" : "comune"),
          radiusKm: z.radiusKm ?? z.radius ?? null
        }))
      });
    }
  }, [activeAreaTab, areaMode, selectionMode, territoryMode, selectedComune?.name, selectedComune?.label, radiusKm, data.activeZoneId, data.campaignZones]);
  const areaContextLabel = areaMode === "radius" ? "nel raggio selezionato" : areaMode === "custom_zone" ? "nell'area selezionata" : "nel comune selezionato";
  const civiciCount = Number(civiciState?.count || 0) || Number(civiciState?.bboxCount || 0);
  const civiciAvailable = Boolean(civiciState?.available) || civiciCount > 0;
  useEffect(() => {
    setThLayerId(layers[0]?.id || null);
  }, [svcType]);
  useEffect(() => {
    setActiveMapLayers(defaultLayerState(svcType));
  }, [svcType]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    // address_points (civici layer) can fail (e.g. Supabase 500/timeout) —
    // this must never block Step 2. Degrade to "Civici: dato non disponibile"
    // and keep the rest of the analysis (comune/settori/famiglie) running.
    if (!civiciLoading && !civiciAvailable) {
      if (isStep2DebugEnabled()) console.warn("[ADDRESS_POINTS_LAYER_UNAVAILABLE]", {
        reason: "civici layer unavailable or failed to load"
      });
      setActiveMapLayers(prev => prev?.civici ? {
        ...prev,
        civici: false
      } : prev);
    }
  }, [civiciLoading, civiciAvailable]);
  useEffect(() => {
    if (!search || search.length < 2) {
      setGeocodeSuggestions([]);
      setCapSuggestions([]);
      return;
    }
    // A request already in flight must not populate another PV after a switch
    // or deletion. Clearing the debounce timer alone cannot cancel its response.
    let cancelled = false;
    const explicitRevision = explicitGeocodeRevisionRef.current;
    const autocompleteCurrent = () => !cancelled && explicitRevision === explicitGeocodeRevisionRef.current;
    const t = setTimeout(async () => {
      if (searchMode === "cap") {
        const trimmed = (search || "").trim();
        const fiveDigitMatch = trimmed.match(/\b(2\d{4}|\d{5})\b/);
        const digitsOnlyMatch = trimmed.match(/^\d{1,5}$/);
        const digitsMatch = fiveDigitMatch ? fiveDigitMatch[0] : (digitsOnlyMatch ? digitsOnlyMatch[0] : null);

        setCapSearchLoading(true);
        let results = [];
        if (digitsMatch) {
          // Prima prova dal DB Supabase per codice postale
          const {
            data: caps,
            error
          } = await supabase.from('geo_postal_areas').select('postal_code, municipality_name').ilike('postal_code', `${digitsMatch}%`).limit(8);
          // Se il DB e vuoto o fallisce, usa il dataset statico locale
          results = !error && caps && caps.length > 0 ? caps : CAP_LOMBARDIA.filter(c => c.postal_code.startsWith(digitsMatch)).slice(0, 8);
        } else {
          // Ricerca per comune o testo (es. "Milano", "Milano (MI)", "Monza")
          const cleanText = trimmed.replace(/\s*\([A-Za-z]{2}\)/g, '').trim();
          if (cleanText.length >= 2) {
            const {
              data: caps,
              error
            } = await supabase.from('geo_postal_areas').select('postal_code, municipality_name').ilike('municipality_name', `%${cleanText}%`).limit(12);
            results = !error && caps && caps.length > 0 ? caps : CAP_LOMBARDIA.filter(c =>
              c.municipality_name.toLowerCase().includes(cleanText.toLowerCase()) ||
              c.postal_code.startsWith(cleanText)
            ).slice(0, 12);
          }
        }
        if (cancelled) return;
        setCapSearchLoading(false);
        setCapSuggestions(results.map(c => ({
          id: c.postal_code,
          name: `${c.postal_code} - ${c.municipality_name}`,
          postalCode: c.postal_code
        })));
        return;
      }
      // Intent indirizzo ("milano via como"): chiedi al geocoder ANCHE gli
      // indirizzi/POI, altrimenti Mapbox fuzzy-matcha solo nomi di comuni e
      // "via como" diventa Cormano/Como — la causa esatta del bug.
      const searchIntent = detectSearchIntent(search);
      const pointSearchIntent = searchMode === "address" && isMovementStep2;
      if (!autocompleteCurrent()) return;
      const mapboxToken = import.meta.env.VITE_MAPBOX_TOKEN;
      if (mapboxToken) {
        try {
          const mapboxTypes = requestedCivicNumber(search) ? "address" : searchIntent.intent === "address" || pointSearchIntent ? "address,place,locality,neighborhood" : "place,locality,neighborhood";
          // G (16014bc): contesto "Italia" aggiunto solo alla richiesta Mapbox
          // per gli indirizzi, non al campo del visitatore.
          const mapboxQuery = searchIntent.intent === "address" && !/\bitalia\b/i.test(search)
            ? `${search.trim().replace(/,\s*$/, "")}, Italia` : search;
          const r = await fetch(`https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(mapboxQuery)}.json?access_token=${mapboxToken}&country=IT&types=${mapboxTypes}&language=it&limit=8`);
          if (!r.ok) throw new Error(`Mapbox ${r.status}`);
          const d = await r.json();
          if (!autocompleteCurrent()) return;
          if (d.features?.length) {
            // placeType conservato per la validazione tab Comune (vedi
            // NIL_LIKE_PLACE_TYPES): "neighborhood" per Brera/Duomo/ecc. NON
            // va rimosso dal filtro `types` sopra — la modalità Raggio usa
            // la STESSA ricerca e lì un quartiere è un centro valido.
            // fullName: il place_name completo del geocoder, usato per il
            // check "dentro Milano" nel dropdown (c.fullName || c.name) —
            // in precedenza solo Nominatim lo valorizzava, quindi Mapbox
            // mancava il fallback e indirizzi di confine sfuggivano.
            const mapboxSuggestions = d.features.map(f => {
              const pt = f.place_type?.[0] || null;
              if (pt === "address" || pt === "poi") {
                const context = Array.isArray(f.context) ? f.context : [];
                const postcode = context.find(x => String(x.id || "").startsWith("postcode"))?.text || null;
                const place = context.find(x => String(x.id || "").startsWith("place"))?.text || null;
                const province = context.find(x => String(x.id || "").startsWith("region"))?.short_code || null;
                const houseNumber = f.address || null;
                const street = f.text || null;
                const fullLabel = f.place_name_it || f.place_name || f.text;
                return {
                  id: f.id,
                  name: fullLabel,
                  fullName: fullLabel,
                  label: [street, houseNumber].filter(Boolean).join(" ") || street || fullLabel,
                  displayName: fullLabel,
                  street,
                  houseNumber,
                  postcode,
                  city: place,
                  comune: place,
                  province,
                  provincia: province ? province.replace(/^IT-/i, "") : null,
                  lat: f.center[1],
                  lng: f.center[0],
                  placeType: pt,
                  providerPlaceId: f.id,
                  precision: pt,
                  source: "mapbox"
                };
              }
              return normalizeLocationResult(f, "mapbox");
            }).filter(Boolean);
            if (!autocompleteCurrent()) return;
            setGeocodeSuggestions(rankLocationResults(mapboxSuggestions, search));
            return;
          }
        } catch {}
      }
      // Mapbox absent/blocked: present explicit search instead of querying
      // the public Nominatim endpoint on every keystroke.
      if (autocompleteCurrent()) setGeocodeSuggestions([]);
    }, 350);
    return () => { cancelled = true; clearTimeout(t); };
  }, [search, searchMode, isMovementStep2, data.activeZoneId]);

  // Fetch municipality boundary from OSM Nominatim when city is selected in "municipality" mode
  const targetComuniList = useMemo(() => {
    if (searchMode !== "municipality") return [];
    if (selectedComuni && selectedComuni.length > 0) return selectedComuni;
    if (city) return [city];
    return [];
  }, [searchMode, selectedComuni, city]);
  useEffect(() => {
    if (searchMode !== "municipality" || targetComuniList.length === 0) {
      // Non azzerare municipalityBoundary qui: la mappa lo mostra solo quando
      // isMunicipalityMode è true, quindi lasciarlo valorizzato mentre si è in
      // Raggio non disegna nulla di sbagliato — ma azzerarlo forzava un nuovo
      // giro completo su Nominatim (rete esterna, senza cache) ogni volta che
      // si tornava su Comune, e se quella singola richiesta falliva/andava in
      // rate-limit il confine restava vuoto finché non si ricambiava comune.
      return;
    }
    const cacheKey = targetComuniList.map(c => normalizeMunicipalityName(c.comune || c.name || c.label)).filter(Boolean).sort().join('|');
    const cached = cacheKey ? municipalityBoundaryCacheRef.current.get(cacheKey) : null;
    if (cached) {
      setMunicipalityBoundary(cached);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const results = await Promise.all(targetComuniList.map(async c => {
          const name = c.comune || c.name || c.label;
          if (!name) return null;
          const cLat = Number(c.lat),
            cLng = Number(c.lng);
          const hasCenter = Number.isFinite(cLat) && Number.isFinite(cLng) && (cLat !== 0 || cLng !== 0);
          // 1) Nominatim, multi-risultato + VALIDAZIONE: il poligono deve
          // (a) essere Polygon/MultiPolygon, (b) non essere provincia/regione,
          // (c) contenere il centroide del comune. Senza questa validazione
          // per "Milano" veniva disegnata la località Milano di Rodano.
          try {
            const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(name + ', Italy')}&format=geojson&polygon_geojson=1&limit=10&dedupe=0`;
            const res = await fetch(url, {
              headers: {
                'User-Agent': 'VolantiniPro/1.0'
              }
            });
            const json = await res.json();
            const candidates = (json.features || []).filter(f => {
              const g = f?.geometry;
              if (!g || g.type !== 'Polygon' && g.type !== 'MultiPolygon') return false;
              const at = f?.properties?.addresstype;
              if (['county', 'state', 'region', 'province'].includes(at)) return false;
              return true;
            });
            const valid = hasCenter ? candidates.find(f => geoJsonContainsPoint(f.geometry, cLat, cLng)) : candidates[0];
            if (valid) {
              return {
                name,
                geometry: valid.geometry
              };
            }
            debugStep2Warn('[MUNICIPALITY_BOUNDARY_REJECTED]', {
              name,
              reason: candidates.length ? 'nessun poligono contiene il centroide' : 'nessun poligono valido da Nominatim',
              candidates: (json.features || []).map(f => f?.properties?.display_name).slice(0, 5)
            });
          } catch (e) {
            debugStep2Warn('[MUNICIPALITY_BOUNDARY_ERROR]', name, e);
          }
          // 2) Fallback: geometria comunale REALE dal nostro backend
          // (analysis-istat, analysisLevel=comune — stessa fonte ISTAT dei KPI).
          // Nessun fallback silenzioso alla prima NIL: se anche questo
          // fallisce, il confine resta assente e viene loggato.
          try {
            if (hasCenter) {
              const baseUrl = import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_SUPABASE_URL;
              const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
              const apiUrl = import.meta.env.VITE_ANALYSIS_ISTAT_URL || (baseUrl ? `${baseUrl}/functions/v1/analysis-istat` : null);
              if (apiUrl) {
                const headers = {};
                if (anonKey && apiUrl.includes('/functions/v1/')) {
                  headers.Authorization = `Bearer ${anonKey}`;
                  headers.apikey = anonKey;
                }
                const r = await fetch(`${apiUrl}?lat=${encodeURIComponent(cLat)}&lng=${encodeURIComponent(cLng)}&radius=3&service=d2d&municipality=${encodeURIComponent(name)}&analysisLevel=comune`, {
                  headers
                });
                const j = await r.json();
                const row = (j?.comuni_breakdown || []).find(x => normalizeMunicipalityName(x?.comune_name || x?.municipality_name) === normalizeMunicipalityName(name) && x?.geometry_geojson);
                if (row) {
                  const geom = typeof row.geometry_geojson === 'string' ? JSON.parse(row.geometry_geojson) : row.geometry_geojson;
                  if (geom && (geom.type === 'Polygon' || geom.type === 'MultiPolygon')) {
                    debugStep2Log('[MUNICIPALITY_BOUNDARY_FALLBACK_BACKEND]', name);
                    return {
                      name,
                      geometry: geom
                    };
                  }
                }
              }
            }
          } catch (e) {
            debugStep2Warn('[MUNICIPALITY_BOUNDARY_FALLBACK_ERROR]', name, e);
          }
          debugStep2Warn('[MUNICIPALITY_BOUNDARY_UNAVAILABLE]', {
            name,
            note: 'nessuna geometria comunale valida — confine non mostrato (nessuna sostituzione con NIL)'
          });
          return null;
        }));
        if (!cancelled) {
          const valid = results.filter(Boolean);
          const resolved = valid.length > 0 ? valid : null;
          if (resolved && cacheKey) municipalityBoundaryCacheRef.current.set(cacheKey, resolved);
          setMunicipalityBoundary(resolved);
          if (resolved) {
            debugStep2Log('[MUNICIPALITY_BOUNDARIES_LOADED]', resolved.map(x => x.name));
          }
        }
      } catch (e) {
        debugStep2Warn('[MUNICIPALITY_BOUNDARY_ERROR]', e);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [targetComuniList, searchMode]);
  useEffect(() => {
    municipalitySwitchAtRef.current = Date.now();
  }, [city?.lat, city?.lng]);
  const activeLay = layers.find(l => l.id === thLayerId) || layers[0];
  const apiZones = useMemo(() => apiData && !apiData.error && apiData.values ? apiToZones(apiData, city, requestedAnalysisLevel, svcType, effectiveRadiusKm) : null, [apiData, city, requestedAnalysisLevel, svcType, effectiveRadiusKm]);
  // Codici ISTAT dei comuni selezionati (2026-11-14): la ricerca comuni non li
  // restituisce. Con piu' comuni la prima richiesta parte senza codici e il
  // backend restituisce le righe per comune con il loro municipality_code: li si
  // copia sui comuni selezionati, cosi' la richiesta successiva filtra per TUTTI
  // i codici (es. Milano con i suoi NIL + Cormano + Bresso).
  useEffect(() => {
    if (!Array.isArray(selectedComuni) || selectedComuni.length < 2 || !Array.isArray(apiZones) || apiZones.length === 0) return;
    const hasCode = c => Boolean(c?.municipality_code || c?.istat_code || c?.comune_code || c?.label === "Milano" || c?.name === "Milano");
    if (selectedComuni.every(hasCode)) return;
    const codeByName = new Map();
    apiZones.forEach(z => {
      const code = String(z?.municipality_code || "");
      if (!z?.isNil && !z?.nilCode && /^\d{6}$/.test(code)) codeByName.set(normalizeMunicipalityName(z.name), code);
    });
    const canEnrich = selectedComuni.some(c => !hasCode(c) && codeByName.has(normalizeMunicipalityName(c.label || c.name)));
    if (!canEnrich) return;
    // Aggiornamento funzionale: si applicano i codici all'elenco PIU' RECENTE,
    // cosi' un comune aggiunto nel frattempo non viene perso.
    setSelectedComuni(prev => {
      if (!Array.isArray(prev)) return prev;
      let changed = false;
      const next = prev.map(c => {
        if (hasCode(c)) return c;
        const code = codeByName.get(normalizeMunicipalityName(c.label || c.name));
        if (!code) return c;
        changed = true;
        return { ...c, municipality_code: code };
      });
      return changed ? next : prev;
    });
  }, [apiZones, selectedComuni]); // eslint-disable-line react-hooks/exhaustive-deps
  const hasUsefulApiZones = useMemo(() => Array.isArray(apiZones) && apiZones.length > 0 && apiZones.some(z => {
    if (svcType === "h2h") return Number(z.poi || 0) > 0;
    if (svcType === "b2b") return Number(z.bizTotal || 0) > 0;
    return Number(z.families || z.familiesInRadius || z.flyersMin || 0) > 0;
  }), [apiZones, svcType]);
  const apiZonesByName = useMemo(() => new Map((apiZones || []).map(z => [String(z.name || "").trim().toLowerCase(), z])), [apiZones]);
  const zonesInRadius = useMemo(() => {
    if (!hasUsefulApiZones || !apiZones) return [];
    const hasCityCoords = Boolean(city && Number.isFinite(Number(city.lat)) && Number.isFinite(Number(city.lng)));
    if (addressSearchError || isRadiusMode && !hasSearchPoint && !hasCityCoords && userModeRef.current === "address") {
      return [];
    }
    let filtered = [...apiZones];

    // userModeRef.current is the user-INTENDED mode (only set via tab click or zone switch).
    // If React state drifts to "address" due to an effect timing issue while the user is
    // on the Comune tab, gateMode stays "municipality" and the correct filter is applied.
    const gateMode = userModeRef.current;
    if (isStep2DebugEnabled()) {
      debugStep2Log("[STEP2_AGGREGATION_MODE]", gateMode);
      if (gateMode !== searchMode) {
        debugStep2Warn("[STEP2_ADDRESS_RESULT_IGNORED_IN_MUNICIPALITY_MODE]", {
          intended: gateMode,
          actual: searchMode,
          communes: filtered.length
        });
      }
      debugStep2Log("[STEP2_RADIUS_FILTER_INPUT]", "Radius:", radiusKm, "Total zones from API:", filtered.length);
    }
    if (gateMode === "municipality") {
      const isCanonicalMilanoNil = z => Boolean(
        z?.isNil === true ||
        z?.territoryLevel === "nil" ||
        Boolean(z?.nilCode) ||
        extractOfficialNilCode(z) !== null
      );
      const isMilanoNilSource = isResidentialStep2 && (
        requestedAnalysisLevel === "nil" ||
        isNilAnalysis === true ||
        filtered.some(isCanonicalMilanoNil)
      );

      // Indirizzo/punto non confermato (es. "Corso Como, Milano"): NON
      // calcolare il comune completo finché l'utente non clicca esplicitamente
      // "Usa Milano comune completo" — vedi hasUnconfirmedAddressPoint e il box
      // dedicato in JSX. Azzera qui, a monte di ogni calcolo NIL/comune, così
      // nessun pannello (KPI, lista zone, mappa) mostra dati del comune intero.
      if (hasUnconfirmedAddressPoint) {
        if (isStep2DebugEnabled()) debugStep2Log("[STEP2_ADDRESS_POINT_UNCONFIRMED_MUNICIPALITY_BLOCKED]", {
          selectedSearchPoint
        });
        filtered = [];
        // §2 ticket — GUARDIA parentComune Milano: se selectedSearchPoint dice
        // parentComune === "Milano" ma il comune matchato dalla lista API è un
        // comune diverso (Cormano, Como, ecc.), blocca l'override — il comune
        // deve restare Milano. Causa originale: reverse geocoding/coordinate di
        // confine risolvono a Cormano, sovrascrivendo Milano silenziosamente.
        // Per sorgente NIL Milano, non collassare cercando una zona denominata letteralmente "milano".
      } else if (!isMilanoNilSource && selectedSearchPoint?.type === "address" && selectedSearchPoint?.parentComune === "Milano" && filtered.length > 0) {
        const milanoZone = filtered.find(z => normalizeMunicipalityName(z.name) === "milano");
        const nonMilanoZones = filtered.filter(z => normalizeMunicipalityName(z.name) !== "milano");
        if (nonMilanoZones.length > 0 && (!milanoZone || filtered.length === nonMilanoZones.length)) {
          // L'API ha restituito zone non-Milano per un indirizzo che è dichiaratamente
          // dentro Milano. Log e blocco.
          if (isStep2DebugEnabled()) {
            debugStep2Log("[STEP2_ADDRESS_PARENT_GUARD]", {
              inputValue: search,
              selectedResultLabel: selectedSearchPoint?.label,
              selectedResultType: selectedSearchPoint?.type,
              selectedResultLat: selectedSearchPoint?.lat,
              selectedResultLng: selectedSearchPoint?.lng,
              detectedSearchIntent: "address",
              parentComune: "Milano",
              selectedComuneBefore: selectedMunicipality,
              attemptedComuneOverride: nonMilanoZones.map(z => z.name).join(", "),
              selectedComuneAfter: "Milano",
              selectedSearchPoint,
              hasUnconfirmedAddressPoint,
              blockedReason: "address_parent_milano_prevents_comune_override"
            });
          }
          // Tiene solo la zona Milano se esiste, altrimenti svuota (l'utente
          // vedrà il box decisionale address-point come fallback).
          filtered = milanoZone ? [milanoZone] : [];
        }
      } else {
        // Match SOLO il comune selezionato: nome normalizzato (lowercase, trim,
        // niente "comune di", niente suffisso provincia/regione dopo la virgola),
        // oppure codice ISTAT identico e non vuoto su entrambi i lati. Nessun
        // fallback al primo elemento del raggio: se non trova match esatto,
        // blocca con warning invece di usare un comune vicino (es. Paderno Dugnano
        // al posto di Varedo).
        const selectedMunicipalityName = normalizeMunicipalityName(selectedMunicipality);
        debugStep2Log("[STEP2_SELECTED_MUNICIPALITY_NAME]", selectedMunicipalityName);
        debugStep2Log("[STEP2_MUNICIPALITY_MATCH_CANDIDATES]", filtered.map(z => ({
          name: z.name,
          normalized: normalizeMunicipalityName(z.name),
          municipality_code: z.municipality_code
        })));
        if (isResidentialStep2 && (requestedAnalysisLevel === "nil" || isMilanoNilSource)) {
          const nilAreas = filtered.filter(isCanonicalMilanoNil);
          // Milano intera insieme ad altri comuni (2026-11-14): i NIL coprono
          // Milano, ma le righe comune degli ALTRI comuni selezionati (es.
          // Cormano, Bresso) arrivano nella stessa risposta e prima venivano
          // scartate, lasciando solo Milano in quantita' e prezzo.
          const otherComuni = (selectedComuni || []).filter(c => normalizeMunicipalityName(c.label || c.name) !== "milano");
          const otherNames = new Set(otherComuni.map(c => normalizeMunicipalityName(c.label || c.name)).filter(Boolean));
          const otherCodes = new Set(otherComuni.map(c => c.municipalityCode || c.municipality_code || null).filter(Boolean).map(String));
          const otherAreas = otherNames.size > 0 ? filtered.filter(z => !isCanonicalMilanoNil(z) && (otherNames.has(normalizeMunicipalityName(z.name)) || (Boolean(z.municipality_code) && otherCodes.has(String(z.municipality_code))))) : [];
          if (nilAreas.length) {
            filtered = [...nilAreas, ...otherAreas];
          } else if ((selectedComuni || []).length > 1) {
            // Nessuna riga NIL (richiesta multi senza codici): Milano arriva come
            // riga comune (dato ISTAT del comune). Si tengono SOLO i comuni
            // selezionati, mai gli altri comuni del raggio di ricerca.
            const allNames = new Set((selectedComuni || []).map(c => normalizeMunicipalityName(c.label || c.name)).filter(Boolean));
            const matchedSelected = filtered.filter(z => allNames.has(normalizeMunicipalityName(z.name)));
            filtered = matchedSelected.length ? matchedSelected : filtered;
          }
        } else {
          const currComuni = selectedComuni && selectedComuni.length > 0 ? selectedComuni : city ? [city] : [];
          // Build both space-normalized and hyphen-normalized name sets for fuzzy matching:
          // the API may return "Bovisio-Masciago" (hyphen) while the user selected "Bovisio Masciago" (space).
          // normalizeMunicipalityName already normalizes hyphens to spaces, so a single set is enough.
          const targetNames = new Set(currComuni.map(c => normalizeMunicipalityName(c.label || c.name)).filter(Boolean));
          const targetCodes = new Set(currComuni.map(c => c.municipalityCode || c.municipality_code || null).filter(Boolean).map(String));
          let matched = filtered.filter(z => {
            const nameMatch = targetNames.has(normalizeMunicipalityName(z.name));
            const codeMatch = Boolean(z.municipality_code) && targetCodes.has(String(z.municipality_code));
            return nameMatch || codeMatch;
          });
          const withinSwitchGracePeriod = Date.now() - municipalitySwitchAtRef.current < 800;
          if (targetNames.size > 0 && matched.length === 0) {
            debugStep2Log("[STEP2_MUNICIPALITY_WAITING_FOR_AREAS]", {
              targetNames: Array.from(targetNames),
              apiLoading,
              filteredCount: filtered.length,
              withinSwitchGracePeriod
            });
          }

          // BUG FIX – Multi-comune: ensure every selected comune appears in the result
          // even if the API returned no matching zone (no data yet, or name mismatch
          // not covered by normalization). Create a minimal "dati parziali" stub so
          // the comune still shows in cards/riepilogo without disappearing silently.
          if (currComuni.length > 1 && !apiLoading && !withinSwitchGracePeriod) {
            const matchedNames = new Set(matched.map(z => normalizeMunicipalityName(z.name)));
            const matchedCodes = new Set(matched.map(z => z.municipality_code).filter(Boolean).map(String));
            const unmatched = currComuni.filter(c => {
              const normalizedName = normalizeMunicipalityName(c.label || c.name);
              const code = String(c.municipalityCode || c.municipality_code || "");
              return !matchedNames.has(normalizedName) && !(code && matchedCodes.has(code));
            });
            if (unmatched.length > 0) {
              debugStep2Log("[STEP2_MULTI_COMUNE_UNMATCHED]", unmatched.map(c => c.label || c.name));
              // Build synthetic fallback zones for unmatched comuni so they appear in UI
              const fallbackZones = unmatched.map((c, fi) => {
                const name = c.label || c.name || `Comune ${fi + 1}`;
                return {
                  id: `fallback_comune_${normalizeMunicipalityName(name).replace(/\s+/g, '_')}_${fi}`,
                  name,
                  municipality_code: c.municipalityCode || c.municipality_code || null,
                  area: 0,
                  pop: 0,
                  families: 0,
                  mailboxes: 0,
                  coverage: 0,
                  volantiniNelRaggio: 0,
                  familiesInRadius: 0,
                  flyersMin: 0,
                  flyersMax: 0,
                  operDays: 1,
                  familyIdx: 0,
                  reachD2D: 0,
                  roiD2D: 0,
                  confD2D: 0,
                  eta14: null,
                  eta34: null,
                  eta64: null,
                  eta65: null,
                  genderM: null,
                  genderF: null,
                  stranieri: null,
                  indVec: null,
                  densita: 0,
                  reddito: null,
                  occup: null,
                  imprese: null,
                  areaType: 'Dati parziali',
                  poi: 0,
                  nearbyBiz: 0,
                  commDens: 0,
                  flowScore: 0,
                  transitStops: 0,
                  trainStations: 0,
                  operDaysH2H: 1,
                  reachH2H: 0,
                  roiH2H: 0,
                  confH2H: 0,
                  hotspots: name,
                  timeSlots: null,
                  strongPts: 0,
                  bizTotal: 0,
                  competitors: 0,
                  commDensB2B: 0,
                  operDaysB2B: 1,
                  cdIdx: 0,
                  reachB2B: 0,
                  roiB2B: 0,
                  confB2B: 0,
                  clusters: 0,
                  topCats: null,
                  targetBiz: 0,
                  strongZone: name,
                  dist: {},
                  geometry: null,
                  geometry_geojson: null,
                  lat: c.lat || null,
                  lng: c.lng || null,
                  isFallback: true,
                  source_flags: ['Comune selezionato — dati non ancora disponibili']
                };
              });
              matched = [...matched, ...fallbackZones];
              debugStep2Log("[STEP2_MULTI_COMUNE_FALLBACK_STUBS]", fallbackZones.map(z => z.name));
            }
          }
          debugStep2Log("[STEP2_FINAL_MUNICIPALITY_AREA]", matched.map(z => z.name));
          filtered = matched;
        }
      }
    } else if (gateMode === "address" || gateMode === "radius") {
      const nilRows = filtered.filter(z => z?.isNil || z?.territoryLevel === "nil" || z?.nilCode);
      const comuneRows = filtered.filter(z => !z?.isNil && z?.territoryLevel !== "nil" && !z?.nilCode);

      if (radiusCenter && Number.isFinite(Number(radiusCenter.lat)) && Number.isFinite(Number(radiusCenter.lng))) {
        const rLat = Number(radiusCenter.lat);
        const rLng = Number(radiusCenter.lng);

        const isContainingZone = (zone) => {
          if (!zone) return false;
          const geom = pickRealComuneGeometry(zone);
          if (geom && geoJsonContainsPoint(geom, rLat, rLng)) return true;
          const zoneCode = extractOfficialNilCode(zone);
          const targetCode = selectedSearchPoint?.nilCode ?? selectedSearchPoint?.nil_code ?? selectedSearchPoint?.nil_id;
          if (targetCode != null && zoneCode != null && String(zoneCode) === String(targetCode)) return true;
          const targetName = selectedSearchPoint?.nilName ?? selectedSearchPoint?.nil_name ?? selectedSearchPoint?.nil;
          if (targetName && normalizeMunicipalityName(zone.name || "") === normalizeMunicipalityName(targetName)) return true;
          return false;
        };

        const sortFn = (a, b) => {
          const aContains = isContainingZone(a);
          const bContains = isContainingZone(b);
          if (aContains && !bContains) return -1;
          if (!aContains && bContains) return 1;

          const aGeom = pickRealComuneGeometry(a);
          const bGeom = pickRealComuneGeometry(b);
          const aCoords = (Number.isFinite(Number(a?.lat)) && Number.isFinite(Number(a?.lng)))
            ? { lat: Number(a.lat), lng: Number(a.lng) }
            : (aGeom ? geoJsonApproxCentroid(aGeom) : null) || getZoneCoords(a, city, 0, filtered.length);
          const bCoords = (Number.isFinite(Number(b?.lat)) && Number.isFinite(Number(b?.lng)))
            ? { lat: Number(b.lat), lng: Number(b.lng) }
            : (bGeom ? geoJsonApproxCentroid(bGeom) : null) || getZoneCoords(b, city, 0, filtered.length);
          const aDist = aCoords ? haversineKm(rLat, rLng, aCoords.lat, aCoords.lng) : 9999;
          const bDist = bCoords ? haversineKm(rLat, rLng, bCoords.lat, bCoords.lng) : 9999;
          return aDist - bDist;
        };

        nilRows.sort(sortFn);
        comuneRows.sort(sortFn);
      }

      if (nilRows.length > 0) {
        // Priority rule for radius mode:
        // 1. Containing NIL of selected address (e.g. BRUZZANO)
        // 2. Other intersected Milano NILs ordered outward
        // 3. Intersected external comuni (e.g. Cormano, Bresso) ordered outward
        filtered = [...nilRows, ...comuneRows];
        if (isStep2DebugEnabled()) {
          debugStep2Log("[STEP2_RADIUS_GUARD_WITH_NIL]", {
            nilRows: nilRows.length,
            comuneRows: comuneRows.length
          });
        }
      } else {
        if (radiusCenter && Number.isFinite(Number(radiusCenter.lat)) && Number.isFinite(Number(radiusCenter.lng))) {
          filtered.sort((a, b) => {
            const aGeom = pickRealComuneGeometry(a);
            const bGeom = pickRealComuneGeometry(b);
            const aContains = aGeom ? geoJsonContainsPoint(aGeom, Number(radiusCenter.lat), Number(radiusCenter.lng)) : false;
            const bContains = bGeom ? geoJsonContainsPoint(bGeom, Number(radiusCenter.lat), Number(radiusCenter.lng)) : false;
            if (aContains && !bContains) return -1;
            if (!aContains && bContains) return 1;
            const aCoords = (Number.isFinite(Number(a?.lat)) && Number.isFinite(Number(a?.lng)))
              ? { lat: Number(a.lat), lng: Number(a.lng) }
              : (aGeom ? geoJsonApproxCentroid(aGeom) : null) || getZoneCoords(a, city, 0, filtered.length);
            const bCoords = (Number.isFinite(Number(b?.lat)) && Number.isFinite(Number(b?.lng)))
              ? { lat: Number(b.lat), lng: Number(b.lng) }
              : (bGeom ? geoJsonApproxCentroid(bGeom) : null) || getZoneCoords(b, city, 0, filtered.length);
            const aDist = aCoords ? haversineKm(Number(radiusCenter.lat), Number(radiusCenter.lng), aCoords.lat, aCoords.lng) : 9999;
            const bDist = bCoords ? haversineKm(Number(radiusCenter.lat), Number(radiusCenter.lng), bCoords.lat, bCoords.lng) : 9999;
            return aDist - bDist;
          });
        }
      }
    }

    // Guardia anti-duplicati: se il backend restituisce due righe per lo stesso
    // comune/NIL (es. join geografico che duplica un confine), sommare
    // famiglie/popolazione/volantini due volte falserebbe ogni KPI a valle
    // (serviceKpis, mappa, riepilogo). Tiene solo la prima occorrenza.
    // ATTENZIONE: per le NIL la chiave deve essere il nil_code, MAI il
    // municipality_code — tutte le 88 NIL di Milano condividono lo stesso
    // municipality_code (015146): usarlo come chiave scartava tutte le NIL
    // tranne la prima (DUOMO), riducendo il comune completo a una sola NIL.
    const seenZoneKeys = new Set();
    const dedupedFiltered = filtered.filter(z => {
      const isNilRow = Boolean(z?.isNil || z?.territoryLevel === "nil" || extractOfficialNilCode(z) !== null);
      const officialCode = extractOfficialNilCode(z);
      const key = isNilRow ? officialCode !== null ? `nil_code_${officialCode}` : `nil_${normalizeMunicipalityName(z?.name || "")}` : z?.municipality_code || normalizeMunicipalityName(z?.name || "");
      if (!key) return true; // nessuna chiave stabile disponibile: non si può giudicare duplicato, si mantiene
      if (seenZoneKeys.has(key)) {
        if (isStep2DebugEnabled()) debugStep2Warn("[STEP2_DUPLICATE_ZONE_DROPPED]", {
          key,
          name: z?.name
        });
        return false;
      }
      seenZoneKeys.add(key);
      return true;
    });
    if (isStep2DebugEnabled()) {
      debugStep2Log("[STEP2_INCLUDED_COMMUNES]", dedupedFiltered.length, dedupedFiltered.map(z => z.name));
      const totalFam = dedupedFiltered.reduce((a, b) => a + (b.families || 0), 0);
      debugStep2Log("[STEP2_FAMILIES_CALC_OUTPUT]", totalFam);
      debugStep2Log("[STEP2_FINAL_SOURCE_LOCKED]", {
        gateMode,
        communes: dedupedFiltered.length,
        families: totalFam
      });
    }
    return dedupedFiltered;
  }, [hasUsefulApiZones, apiZones, searchMode, selectedMunicipality, selectedComuni, primaryMunicipalityCode, radiusKm, apiLoading, isResidentialStep2, requestedAnalysisLevel, hasUnconfirmedAddressPoint, radiusCenter, city]);
  // Blocco di sicurezza Comune Milano: è VIETATO usare una sola NIL come
  // "comune completo". Se l'analisi NIL in modalità Comune (toggle manuale
  // spento) produce 0-1 NIL a caricamento finito, i dati comune completo NON
  // sono disponibili: niente DUOMO/9.589/10.548 come totali comunali — la UI
  // mostra il messaggio esplicito e i KPI degradano a "dato non disponibile".
  const milanoComuneNilInsufficient = isComuneMode && isNilAnalysis && !nilManualMode && !hasUnconfirmedAddressPoint && !apiLoading && zonesInRadius.length <= 1;
  // Comuni realmente coinvolti nella selezione corrente — derivato da
  // zonesInRadius (già filtrato SOLO sui comuni scelti manualmente in modalit�
  // Comune, o sui comuni nel raggio con i guard anti-regressione in modalit�
  // Raggio), MAI dal dump grezzo apiData.comuni_breakdown (che in modalit�
  // Comune multi-selezione può contenere centinaia di comuni per via
  // dell'allargamento tecnico del raggio di query — effectiveRadiusKm —
  // usato solo per recuperare i dati dall'API, non per definire la selezione).
  const allMunicipalityCodesInSelection = useMemo(() => {
    const rows = zonesInRadius || [];
    const codes = rows.map(z => z?.municipality_code || z?.comune_code).filter(Boolean);
    return Array.from(new Set(codes));
  }, [zonesInRadius]);
  // useDusafLanduse e useDemographicIndicatorsForMunicipalities erano fuori
  // scope (file rimossi) — fallback neutri derivati dai dati già esistenti:
  // dusafLanduse resta "non disponibile" (la UI già gestisce `?.available`
  // ovunque), effectiveDemoData usa demoData (comune singolo, hook ancora
  // presente) invece dell'aggregazione multi-comune rimossa.
  const dusafLanduse = null;
  const dusafLoading = false;
  const dusafError = null;
  const municipalityDemoAgg = null;
  const municipalityDemoLoading = false;
  const effectiveDemoData = demoData;
  useEffect(() => {
    if (!apiData) return;
    const nilRows = Array.isArray(apiData.nil_breakdown) && apiData.nil_breakdown.length ? apiData.nil_breakdown : (apiData.comuni_breakdown || []).filter(row => row?.territory_level === "nil");
    const territoryLevel = nilRows.length ? "nil" : activeAnalysisLevel;
  }, [apiData, requestedAnalysisLevel, activeAnalysisLevel, zonesInRadius]);
  // REGRESSION Step 2 Comune: se l'analisi ha restituito valori aggregati
  // reali per il comune (famiglie / volantini consigliati), NON e' "dato non
  // disponibile" — apiToZones sintetizza gia' una zona-comune. "Unavailable"
  // solo quando davvero non c'e' ne' breakdown ne' valori aggregati.
  const apiHasAggregateValues = Boolean(
    apiData && !apiData.error && apiData.values &&
    ((Number(apiData.values.famiglie_stimate) || 0) > 0 || (Number(apiData.values.volantini_consigliati) || 0) > 0)
  );
  // `apiRequestSettled` = !apiLoading && !apiPending: NON dichiarare
  // "unavailable" finche' la richiesta analysis-istat e' ancora in debounce o
  // in volo (era il falso negativo del ticket: "apiRequestFired:false" loggato
  // nello stesso commit in cui i parametri diventano validi).
  const territorialDataUnavailable = Boolean(city && apiRequestSettled && !hasUsefulApiZones && !apiHasAggregateValues);

  // [STEP2_ANALYSIS_GATE] — diagnostica TEMPORANEA (ticket "analysis-istat
  // REQUEST NOT FIRING"): rende evidente in prod QUALE condizione blocca la
  // query territoriale. Nessun secret loggato.
  const analysisGateSigRef = useRef(null);
  useEffect(() => {
    if (!city) return;
    const latN = Number(analysisParams.lat);
    const lngN = Number(analysisParams.lng);
    const radN = Number(analysisParams.radiusKm);
    const municipalityOk = Boolean(analysisParams.municipality);
    const latOk = Number.isFinite(latN) && latN !== 0;
    const lngOk = Number.isFinite(lngN) && lngN !== 0;
    const radiusOk = Number.isFinite(radN) && radN > 0;
    const serviceOk = Boolean(analysisParams.serviceType);
    const analysisLevelOk = analysisParams.analysisLevel === "comune" || analysisParams.analysisLevel === "nil";
    const zoneActive = municipalityOk && latOk && lngOk && radiusOk;
    const shouldFetch = zoneActive && serviceOk;
    let reasonBlocked = null;
    if (!municipalityOk) reasonBlocked = "missing-municipality";
    else if (!latOk) reasonBlocked = "invalid-lat";
    else if (!lngOk) reasonBlocked = "invalid-lng";
    else if (!radiusOk) reasonBlocked = "invalid-radius";
    else if (!serviceOk) reasonBlocked = "missing-service";
    else if (apiPending) reasonBlocked = "pending-debounce";
    else if (!apiRequestFired) reasonBlocked = "no-request-after-settle";
    const payload = {
      shouldFetch,
      municipalityOk,
      latOk,
      lngOk,
      radiusOk,
      serviceOk,
      analysisLevelOk,
      zoneActive,
      coverageMode,
      apiPending,
      apiRequestFired,
      reasonBlocked,
    };
    // Logga SOLO quando lo stato del gate cambia davvero: prima spammava ad
    // ogni render (analysisParams e' un oggetto nuovo ogni volta).
    const sig = JSON.stringify(payload);
    if (analysisGateSigRef.current === sig) return;
    analysisGateSigRef.current = sig;
    // Diagnostica TEMPORANEA (tickets 17-22): ora gated dietro il debug flag
    // Step 2 — in produzione non stampa nulla (nessuno spam in console).
    if (isStep2DebugEnabled()) console.warn("[STEP2_ANALYSIS_GATE]", payload); // eslint-disable-line no-console
  }, [city, analysisParams.municipality, analysisParams.lat, analysisParams.lng, analysisParams.radiusKm, analysisParams.serviceType, analysisParams.analysisLevel, coverageMode, apiPending, apiRequestFired]);

  useEffect(() => {
    if (!city || !apiRequestSettled) return;
    // Diagnostica sicura (nessun secret): rende visibile in prod il caso in
    // cui l'UI mostra "dato non disponibile" pur avendo una richiesta valida
    // / una risposta con valori. Serve a localizzare il binding rotto.
    if (!hasUsefulApiZones && isStep2DebugEnabled()) {
      // eslint-disable-next-line no-console
      console.warn("[STEP2_TERRITORIAL_STATE]", {
        municipality: selectedMunicipality || null,
        analysisLevel: requestedAnalysisLevel,
        lat: Number.isFinite(Number(queryCenterLat)) ? Number(queryCenterLat) : null,
        lng: Number.isFinite(Number(queryCenterLng)) ? Number(queryCenterLng) : null,
        radiusKm: effectiveRadiusKm,
        apiRequestFired: Boolean(apiData) || Boolean(apiError),
        apiPending,
        apiError: apiError || null,
        apiHasValues: Boolean(apiData?.values),
        apiFamilies: apiData?.values?.famiglie_stimate ?? null,
        comuniBreakdown: Array.isArray(apiData?.comuni_breakdown) ? apiData.comuni_breakdown.length : null,
        apiZonesLen: Array.isArray(apiZones) ? apiZones.length : null,
        territorialDataUnavailable,
      });
    }
  }, [city, apiRequestSettled, apiPending, hasUsefulApiZones, selectedMunicipality, requestedAnalysisLevel, queryCenterLat, queryCenterLng, effectiveRadiusKm, apiData, apiError, apiZones, territorialDataUnavailable]);
  const capZones = useMemo(() => selectedCaps.map(cap => capDataMap[cap]).filter(zone => zone && !zone.unavailable), [selectedCaps, capDataMap]);
  const allZones = useMemo(() => [...zonesInRadius, ...capZones], [zonesInRadius, capZones]);
  // Auto-selezione zone (P1-A): la selezione di default è "tutte le zone
  // disponibili" (Comune completo, tutti i comuni multi, tutte le zone nel
  // raggio, tutte le NIL). PRIMA questo effect rifaceva
  // setSelected(zonesInRadius.map(id)) ad OGNI ricompute di `zonesInRadius`
  // (identità array nuova anche a contenuto invariato: refresh apiData, tweak
  // raggio, toggle tab), sovrascrivendo una selezione manuale NIL / custom /
  // multi-zona parziale (es. ciclo Via Oroboni → BRUZZANO → Milano completo →
  // BRUZZANO → Raggio → BRUZZANO perdeva BRUZZANO).
  // Ora:
  //  - se `selected` (filtrato agli id ancora esistenti) è un SOTTOINSIEME
  //    proprio non vuoto della lista corrente → è una scelta manuale: si
  //    preserva (scartando solo id spariti), non si espande;
  //  - se `selected` è vuoto, oppure copriva TUTTA la lista precedente, oppure
  //    copre già tutta la lista corrente → default = tutte le zone correnti
  //    (riscrive solo se diverge davvero, così un refresh apiData a parità di
  //    id non causa né clobber né re-render);
  //  - i mode-switch (switchToNilMode/switchToRadiusMode/"Comune completo"/
  //    resetActiveZone) azzerano già `selected` a [] → qui riparte da "tutte".
  const prevAvailableZoneIdsRef = useRef([]);
  useEffect(() => {
    const availableIds = hasUsefulApiZones ? (zonesInRadius || []).map(z => z.id) : [];
    const prevAvailableIds = prevAvailableZoneIdsRef.current || [];
    prevAvailableZoneIdsRef.current = availableIds;
    // ISOLAMENTO PV: zonesInRadius di un'analisi non ancora adottata dal PV
    // attivo appartengono a un altro territorio -> non toccare la selezione
    // (NIL -> Raggio restringeva le 7 NIL di Via Torino alla sola DUOMO).
    if (!analysisOwnedByActiveZone) return;
    // D1 (2026-11-23): le NIL scelte a mano non vengono mai sovrascritte dalla
    // selezione automatica, in qualunque modalita' (anche da indirizzo/raggio),
    // al cambio PV o all'aggiornamento dell'analisi.
    if (nilManualMode && isResidentialStep2) return;
    // FASE 1 MULTI-ZONE: una zona appena aggiunta non ha ancora territorio ma
    // apiData/zonesInRadius sono ancora quelli della zona precedente: non
    // auto-selezionare quelle NIL/comuni nella nuova zona.
    if ((data.campaignZones || []).length > 1 && (!city && searchMode !== "cap" || (localZoneId || null) !== (data.activeZoneId || null))) return;
    setSelected(prev => resolveZoneAutoSelection({
      hasUsefulApiZones,
      availableIds,
      prevAvailableIds,
      currentSelected: prev,
      // In Raggio automatico tutte le zone disponibili sono selezionate:
      // non confondere l'auto-selezione del raggio precedente con una scelta
      // manuale. Le NIL selezionate esplicitamente restano preservate.
      forceAllAvailable: isRadiusMode && !nilManualMode,
    }));
  }, [hasUsefulApiZones, zonesInRadius, nilManualMode, isComuneMode, isRadiusMode, isResidentialStep2, requestedAnalysisLevel]); // eslint-disable-line react-hooks/exhaustive-deps

  // Anteprima NIL per indirizzo Milano non ancora confermato (es. Via Brera):
  // calcolata prima di selZones per consentire al calcolo coperture/KPI e alla
  // mappa di agganciare istantaneamente la zona corrispondente all'indirizzo o alla scelta manuale.
  const addressPreviewNilZones = useMemo(() => {
    if (!hasUnconfirmedAddressPoint || !selectedSearchPoint || !Number.isFinite(Number(selectedSearchPoint.lat)) || !Number.isFinite(Number(selectedSearchPoint.lng))) {
      return null;
    }
    const ptLat = Number(selectedSearchPoint.lat);
    const ptLng = Number(selectedSearchPoint.lng);
    const pool = new Map();
    const addCandidates = arr => {
      if (!Array.isArray(arr)) return;
      arr.forEach(z => {
        if (z && (z.isNil || z.territoryLevel === "nil" || extractOfficialNilCode(z) !== null)) {
          const code = extractOfficialNilCode(z);
          const name = z.name ?? z.nil_name ?? z.comune_name;
          const key = code !== null ? `nil_code_${code}` : z.id ? `id_${String(z.id).toLowerCase()}` : normalizeMunicipalityName(name || "");
          const hasReadableNilIdentity = Boolean(name || code || z.id);
          if (key && hasReadableNilIdentity && !pool.has(key)) {
            const fam = Number(z.families ?? z.households ?? z.households_in_radius ?? z.households_total ?? z.famiglie ?? 0);
            const pop = Number(z.pop ?? z.population ?? z.population_in_radius ?? z.population_total ?? 0);
            const area = Number(z.area ?? z.area_km2 ?? 1);
            const coverage = Number(z.coverage ?? z.pct_copertura ?? 100);
            const vol = Number(z.volantiniNelRaggio ?? z.volantini_nel_raggio ?? z.volantini_consigliati ?? z.flyersMin ?? 0);
            pool.set(key, {
              ...z,
              id: z.id ?? (code ? `nil_${String(code).toLowerCase().replace(/\s+/g, '_')}` : `nil_${String(name).toLowerCase().replace(/\s+/g, '_')}`),
              name: name ?? "NIL",
              nilCode: code ?? null,
              isNil: true,
              territoryLevel: "nil",
              families: fam,
              pop: pop,
              area: area,
              coverage: coverage,
              volantiniNelRaggio: vol,
              flyersMin: Number(z.flyersMin ?? vol),
              flyersMax: Number(z.flyersMax ?? vol * 1.1)
            });
          }
        }
      });
    };
    addCandidates(apiZones);
    addCandidates(allZones);
    addCandidates(apiData?.nil_breakdown);
    const candidates = Array.from(pool.values()).filter(z => Boolean(z?.name || extractOfficialNilCode(z) !== null || z?.id));
    if (candidates.length === 0) return {
      main: null,
      nearby: [],
      all: []
    };
    const withDist = candidates.map(z => {
      const geom = pickRealComuneGeometry(z);
      const contains = geoJsonContainsPoint(geom, ptLat, ptLng);
      let dist = contains ? 0 : null;
      if (dist === null) {
        if (Number.isFinite(Number(z.lat)) && Number.isFinite(Number(z.lng))) {
          dist = haversineKm(ptLat, ptLng, Number(z.lat), Number(z.lng));
        } else {
          const c = geoJsonApproxCentroid(geom);
          if (c) dist = haversineKm(ptLat, ptLng, c.lat, c.lng);
        }
      }
      return {
        z,
        geom,
        contains,
        dist: dist != null ? dist : 9999
      };
    });
    const containing = withDist.filter(item => item.contains);
    const seenContainingCodes = new Set();
    const containingCandidates = [];
    containing.forEach(item => {
      if (!item?.z) return;
      const code = extractOfficialNilCode(item.z);
      const dedupKey = code !== null ? `nil_code_${code}` : item.z.id ? `id_${String(item.z.id).toLowerCase()}` : normalizeMunicipalityName(item.z.name || "");
      if (!seenContainingCodes.has(dedupKey)) {
        seenContainingCodes.add(dedupKey);
        containingCandidates.push(item.z);
      }
    });
    let mainNil = null;
    if (containingCandidates.length > 0) {
      mainNil = containingCandidates.length === 1 ? containingCandidates[0] : null;
    } else {
      withDist.sort((a, b) => a.dist - b.dist);
      if (withDist[0] && withDist[0].dist <= 3) {
        mainNil = withDist[0].z;
      }
    }
    withDist.sort((a, b) => a.dist - b.dist);
    const seenNearbyCodes = new Set(containingCandidates.map(z => {
      const c = extractOfficialNilCode(z);
      return c !== null ? `nil_code_${c}` : z.id ? `id_${String(z.id).toLowerCase()}` : normalizeMunicipalityName(z.name || "");
    }));
    const nearby = [];
    withDist.forEach(item => {
      if (!item?.z || item.dist > 2.5) return;
      const c = extractOfficialNilCode(item.z);
      const dedupKey = c !== null ? `nil_code_${c}` : item.z.id ? `id_${String(item.z.id).toLowerCase()}` : normalizeMunicipalityName(item.z.name || "");
      if (!seenNearbyCodes.has(dedupKey)) {
        seenNearbyCodes.add(dedupKey);
        nearby.push(item.z);
      }
    });
    const seenAllCodes = new Set();
    const all = [];
    [...(containingCandidates.length > 1 ? containingCandidates : [mainNil]), ...nearby].filter(Boolean).forEach(z => {
      const code = extractOfficialNilCode(z);
      const dedupKey = code !== null ? `nil_code_${code}` : z.id ? `id_${String(z.id).toLowerCase()}` : normalizeMunicipalityName(z.name || "");
      if (!seenAllCodes.has(dedupKey)) {
        seenAllCodes.add(dedupKey);
        all.push(z);
      }
    });
    if (isStep2DebugEnabled()) {
      debugStep2Log("[STEP2_ADDRESS_PREVIEW_NILS]", {
        ptLat,
        ptLng,
        main: mainNil?.name || null,
        containingCandidates: containingCandidates.map(z => ({
          id: z.id,
          code: extractOfficialNilCode(z),
          name: z.name
        })),
        nearby: nearby.map(z => z.name)
      });
    }
    return {
      main: mainNil,
      containingCandidates,
      requiresExplicitNilChoice: containingCandidates.length > 1,
      nearby,
      all
    };
  }, [hasUnconfirmedAddressPoint, selectedSearchPoint, apiData, apiZones, allZones]);

  // getFinalAreasForMode: in municipality mode, bypass stale `selected` state and use
  // zonesInRadius directly (already gated to 1 zone by userModeRef). In radius/address
  // mode, filter allZones by `selected` to preserve per-zone toggle behaviour.
  const selZones = useMemo(() => {
    if (searchMode === "cap") {
      return selectedCaps.map(cap => capDataMap[cap]).filter(zone => zone && !zone.unavailable);
    }
    const gateMode = userModeRef.current;
    debugStep2Log("[STEP2_ACTIVE_TAB]", searchMode);
    debugStep2Log("[STEP2_FINAL_MODE]", gateMode);
    let areas;
    if (gateMode === "municipality") {
      areas = zonesInRadius; // already filtered to target zones; bypasses stale `selected`
      // Modalità NIL manuale o selezione esplicita NIL:
      if ((isNilAnalysis || nilManualMode || requestedAnalysisLevel === "nil") && selected.length > 0) {
        const selIndexOf = z => {
          const byId = selected.indexOf(z.id);
          return byId >= 0 ? byId : selected.indexOf(String(z.nilCode || z.nil_code));
        };
        // Fuori dalla NIL manuale (es. Milano intera + altri comuni) le righe
        // comune non-NIL restano: `selected` elenca solo i NIL di Milano.
        const isNilArea = z => Boolean(z?.isNil === true || z?.territoryLevel === "nil" || z?.nilCode || z?.nil_code);
        const picked = areas.filter(z => selIndexOf(z) >= 0 || (!nilManualMode && !isNilArea(z)));
        // Ordine = ordine di selezione (la NIL di partenza per prima, poi quelle
        // aggiunte dal cliente): e' l'ordine con cui l'allocazione automatica
        // assegna il residuo, cosi' il residuo va alla NIL aggiunta e non a
        // quella di partenza. Solo NIL manuale: gli altri flussi restano invariati.
        if (nilManualMode) picked.sort((a, b) => selIndexOf(a) - selIndexOf(b));
        if (picked.length > 0) areas = picked;
      } else if (hasUnconfirmedAddressPoint && !addressFullCoverageConfirmed && !nilManualMode) {
        // Se l'utente ha selezionato un indirizzo all'interno di Milano (es. Via Brera 5) e non ha confermato
        // "Usa Milano comune completo", mostriamo le famiglie e i KPI del NIL intersecato (es. BRERA: 6.705)
        // anziché l'aggregato dell'intero comune di Milano (744.299).
        const targetNil = addressPreviewNilZones?.main || addressPreviewNilZones?.containingCandidates?.[0] || addressPreviewNilZones?.all?.[0];
        if (targetNil) {
          const targetCode = targetNil.nilCode ?? targetNil.nil_code;
          const targetName = targetNil.name ?? targetNil.nil_name ?? targetNil.comune_name;
          const matched = areas.find(z => targetCode != null && (String(z.nilCode ?? z.nil_code) === String(targetCode) || String(z.id) === `nil_${String(targetCode).toLowerCase().replace(/\s+/g, '_')}`) || targetName && normalizeMunicipalityName(z.name ?? "") === normalizeMunicipalityName(targetName)) || {
            ...targetNil,
            id: targetNil.id ?? (targetCode ? `nil_${String(targetCode).toLowerCase().replace(/\s+/g, '_')}` : `nil_${String(targetName).toLowerCase().replace(/\s+/g, '_')}`),
            name: targetName ?? "NIL selezionato",
            nilCode: targetCode ?? null,
            isNil: true,
            families: Number(targetNil.families ?? targetNil.households ?? targetNil.households_in_radius ?? targetNil.households_total ?? 0),
            pop: Number(targetNil.pop ?? targetNil.population ?? targetNil.population_in_radius ?? targetNil.population_total ?? 0),
            area: Number(targetNil.area ?? targetNil.area_km2 ?? 1),
            coverage: Number(targetNil.coverage ?? targetNil.pct_copertura ?? 100),
            volantiniNelRaggio: Number(targetNil.volantiniNelRaggio ?? targetNil.volantini_nel_raggio ?? targetNil.volantini_consigliati ?? 0),
            flyersMin: Number(targetNil.flyersMin ?? targetNil.volantiniNelRaggio ?? targetNil.volantini_consigliati ?? 0)
          };
          areas = [matched];
        }
      }
      // Blocco di sicurezza: 0-1 NIL non è un comune completo — degrada a
      // "dati non disponibili" invece di mostrare DUOMO come totale Milano.
      if (milanoComuneNilInsufficient) {
        debugStep2Warn("[STEP2_MILANO_COMUNE_NIL_INSUFFICIENT]", {
          nilCount: areas.length
        });
        areas = [];
      }
      // Guard: block multi-zone result ONLY when the user is in genuine single-comune mode
      // (no selectedComuni, or exactly 1 comune). With 2+ comuni selected, the multi-zone
      // result is intentional — do NOT cap to [areas[0]].
      const multiComuneSelected = selectedComuni && selectedComuni.length > 1;
      const isMilanoTarget = Boolean(selectedMunicipality && normalizeMunicipalityName(selectedMunicipality) === "milano" || city && normalizeMunicipalityName(city.name || city.label) === "milano");
      if (areas.length > 1 && !isNilAnalysis && !multiComuneSelected && !isMilanoTarget) {
        debugStep2Warn("[STEP2_MUNICIPALITY_MULTI_AREA_BLOCKED]", areas.length, "→ forcing to 1 (single-comune mode)");
        areas = [areas[0]];
      }
    } else {
      areas = allZones.filter(z => selected.includes(z.id));
    }

    // [STEP2_MULTI_COMUNE_DEBUG] — behind debug flag to avoid console noise
    if (isStep2DebugEnabled() && gateMode === "municipality") {
      const distributionZones = areas;
      debugStep2Log("[STEP2_MULTI_COMUNE_DEBUG]", {
        selectedComuni: (selectedComuni || []).map(c => ({
          id: c.id,
          name: c.name || c.label,
          istatCode: c.municipalityCode || c.municipality_code || null,
          hasBoundary: Boolean(c.boundary || c.geometry),
          families: c.families || c.households || c.householdsTotal || 0
        })),
        distributionZones: distributionZones.map(z => ({
          id: z.id,
          name: z.name,
          hasBoundary: Boolean(z.geometry || z.geometry_geojson),
          families: z.families || z.households || z.householdsTotal || 0,
          isFallback: Boolean(z.isFallback),
          reasonIncluded: z.isFallback ? 'fallback_stub_comune_selezionato_senza_dati_api' : 'matched_api_zone'
        })),
        selectedCount: (selectedComuni || []).length,
        distributionCount: distributionZones.length,
        multiComuneSelected: Boolean(selectedComuni && selectedComuni.length > 1),
        isNilAnalysis
      });
    }
    debugStep2Log("[STEP2_FINAL_AREAS_FOR_COVERAGE]", areas.length, areas.map(z => z.name));
    return areas;
  }, [searchMode, selectedCaps, capDataMap, zonesInRadius, allZones, selected, isNilAnalysis, selectedComuni, nilManualMode, milanoComuneNilInsufficient, hasUnconfirmedAddressPoint, addressFullCoverageConfirmed, addressPreviewNilZones, requestedAnalysisLevel]);

  // Risolve pendingNilPreselectName (vedi selectMilanoAsNil) non appena le
  // 88 NIL di Milano sono caricate: seleziona SOLO quella cliccata dal
  // dropdown ("Brera" ecc.), non tutte.
  useEffect(() => {
    if (!pendingNilPreselectName || !nilManualMode) return;
    const target = normalizeMunicipalityName(pendingNilPreselectName);
    const match = zonesInRadius.find(z => normalizeMunicipalityName(z.name) === target);
    if (match) {
      setSelected([match.id]);
      setPendingNilPreselectName(null);
      debugStep2Log("[NIL_SUGGESTION_PRESELECT_APPLIED]", {
        name: match.name,
        id: match.id
      });
    }
  }, [pendingNilPreselectName, nilManualMode, zonesInRadius]);
  async function handleCapSelect(capSuggestion) {
    setSearch("");
    setDropOpen(false);
    if (selectedCaps.includes(capSuggestion.postalCode)) return;
    const localEntry = CAP_LOMBARDIA.find(c => c.postal_code === capSuggestion.postalCode);
    const unavailableCap = {
      id: `cap_${capSuggestion.postalCode}`,
      name: `CAP ${capSuggestion.postalCode}`,
      postalCode: capSuggestion.postalCode,
      municipalityName: localEntry?.municipality_name || capSuggestion.name,
      isCap: true,
      unavailable: true,
      unavailableMessage: "Dati CAP non disponibili. Usa Comune o Indirizzo + raggio."
    };
    try {
      const {
        data: analysis,
        error
      } = await supabase.rpc('get_postal_areas_analysis', {
        postal_codes: [capSuggestion.postalCode]
      });
      if (!error && analysis && analysis[0]) {
        const zone = capToZone(analysis[0], selectedCaps.length);
        setCapDataMap(prev => ({
          ...prev,
          [capSuggestion.postalCode]: zone
        }));
      } else if (localEntry) {
        const isMilano = (localEntry.municipality_name || "").toLowerCase().includes("milano");
        const fallbackAnalysis = {
          postal_code: capSuggestion.postalCode,
          municipality_name: localEntry.municipality_name || capSuggestion.name,
          households_estimated: isMilano ? 6500 : 4200,
          population_estimated: isMilano ? 14500 : 9500,
          area_km2: 3.2,
          recommended_flyers: isMilano ? 6800 : 4400,
          geometry_geojson: null,
          source_flags: ['Stima territoriale CAP']
        };
        const zone = capToZone(fallbackAnalysis, selectedCaps.length);
        setCapDataMap(prev => ({
          ...prev,
          [capSuggestion.postalCode]: zone
        }));
      } else {
        setCapDataMap(prev => ({
          ...prev,
          [capSuggestion.postalCode]: unavailableCap
        }));
      }
    } catch {
      if (localEntry) {
        const isMilano = (localEntry.municipality_name || "").toLowerCase().includes("milano");
        const fallbackAnalysis = {
          postal_code: capSuggestion.postalCode,
          municipality_name: localEntry.municipality_name || capSuggestion.name,
          households_estimated: isMilano ? 6500 : 4200,
          population_estimated: isMilano ? 14500 : 9500,
          area_km2: 3.2,
          recommended_flyers: isMilano ? 6800 : 4400,
          geometry_geojson: null,
          source_flags: ['Stima territoriale CAP']
        };
        const zone = capToZone(fallbackAnalysis, selectedCaps.length);
        setCapDataMap(prev => ({
          ...prev,
          [capSuggestion.postalCode]: zone
        }));
      } else {
        setCapDataMap(prev => ({
          ...prev,
          [capSuggestion.postalCode]: unavailableCap
        }));
      }
    }
    setSelectedCaps(prev => [...prev, capSuggestion.postalCode]);
  }
  function zCap(z) {
    return svcType === "d2d" ? z.families : svcType === "h2h" ? z.poi * 2 : z.bizTotal * 3;
  }
  function toggleZone(id) {
    setPartialCoverageConfirmed(false);
    setCoverageDecision(null);
    setCoverageStrategy(null);
    if (id.startsWith("cap_")) {
      const cp = id.replace("cap_", "");
      setSelectedCaps(prev => prev.includes(cp) ? prev.filter(x => x !== cp) : [...prev, cp]);
    } else {
      setSelected(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
    }
  }

  // "Brera non è un comune, è una NIL di Milano" → seleziona Milano come
  // comune (unico comune con dataset NIL) e attiva la modalità NIL manuale,
  // pre-selezionando la NIL cliccata non appena la lista delle 88 NIL carica.
  // Geocoding dedicato a "Milano" (stessi endpoint già usati dalla ricerca
  // sopra) invece di riusare le coordinate del quartiere cliccato: servono
  // le coordinate del COMUNE per il raggio tecnico ≥15km che recupera tutte
  // le NIL, non quelle di un singolo quartiere.
  async function resolveMilanoCity() {
    let milano = null;
    const mapboxToken = import.meta.env.VITE_MAPBOX_TOKEN;
    if (mapboxToken) {
      const r = await fetch(`https://api.mapbox.com/geocoding/v5/mapbox.places/Milano.json?access_token=${mapboxToken}&country=IT&types=place&language=it&limit=1`);
      const d = await r.json();
      const f = d.features?.[0];
      if (f) milano = {
        id: f.id,
        name: "Milano",
        label: "Milano",
        lat: f.center[1],
        lng: f.center[0]
      };
    }
    if (!milano) {
      const r = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent("Milano, Italy")}&countrycodes=it&format=json&limit=1&featuretype=city`);
      const d = await r.json();
      const f = d[0];
      if (f) milano = {
        id: f.place_id,
        name: "Milano",
        label: "Milano",
        lat: parseFloat(f.lat),
        lng: parseFloat(f.lon)
      };
    }
    return milano;
  }

  // Indirizzo/punto dentro Milano ("Milano via Como", "Piazza Duomo Milano"):
  // il comune resta Milano (comune completo), ma il punto cercato diventa il
  // centro preferito della modalità Raggio (radiusCenterSource = "address").
  function startManualPinSelection() {
    ++milanoSelectionRevisionRef.current;
    setManualPinMode(true);
    setAddressSearchError("");
    setDropOpen(false);
    // B3 (bd6fad4): su telefono chiude la tastiera e porta subito la mappa in
    // vista. Il punto resta non selezionato finche' non si tocca la mappa.
    if (typeof document !== "undefined") {
      document.activeElement?.blur?.();
      requestAnimationFrame(() => document.getElementById("step2-map-target")?.scrollIntoView({ behavior: "smooth", block: "start" }));
    }
  }
  async function handleManualMapClick(coords) {
    if (!coords || !Number.isFinite(Number(coords?.lat)) || !Number.isFinite(Number(coords?.lng))) return;
    const ownerZoneId = activeZoneIdRef.current;
    setManualPinMode(false);
    const lat = Number(coords.lat);
    const lng = Number(coords.lng);
    const isMilanoName = name => normalizeMunicipalityName(name || "") === "milano";
    const currentCityName = city?.label || city?.name || null;
    // Oss. 2 (collaudo 2026-11-23): il comune viene dalle coordinate toccate,
    // non piu' sempre "Milano". Se la geocodifica inversa non risponde resta
    // il comportamento precedente (comune attivo, altrimenti Milano).
    const reverse = await reverseGeocodeComune({ lat, lng, mapboxToken: import.meta.env.VITE_MAPBOX_TOKEN });
    // Il PV puo' essere cambiato durante l'attesa: mai applicare il punto a un altro PV.
    if (activeZoneIdRef.current !== ownerZoneId) return;
    const reverseName = reverse?.name || null;
    const parentComune = reverseName
      ? (isMilanoName(reverseName) ? "Milano" : reverseName)
      : (isMilanoName(currentCityName) ? "Milano" : currentCityName || "Milano");
    const point = {
      type: "manual_point",
      label: "Punto selezionato sulla mappa",
      lat,
      lng,
      parentComune
    };
    setSelectedSearchPoint(point);
    setAddressSearchError("");
    switchToRadiusMode();
    // B2 (2026-11-23): switchToRadiusMode legge il punto precedente (stato non
    // ancora aggiornato). In un PV nuovo, senza comune ne' indirizzo salvato, il
    // raggio restava "non confermato" e i KPI "Dato non disponibile" anche con
    // l'analisi arrivata. Il centro e' il punto appena scelto.
    setRadiusSelectionConfirmed(Number(radius || 3) > 0);
    persistCoverageAddress({ label: point.label, lat: point.lat, lng: point.lng, municipality: point.parentComune });
    const cityMatchesPoint = Boolean(currentCityName) && normalizeMunicipalityName(currentCityName) === normalizeMunicipalityName(parentComune);
    if (cityMatchesPoint) return;
    // Comune attivo ma reverse fallito: si tiene il comune attivo.
    if (city && !reverseName) return;
    // Nessun comune attivo, oppure il punto e' in un altro comune (come la
    // ricerca di un indirizzo in un altro comune): il comune del PV diventa
    // quello del punto.
    if (parentComune === "Milano") {
      const milano = await resolveMilanoCity();
      // Anche qui: mai applicare Milano a un PV diverso da quello del tocco.
      if (activeZoneIdRef.current !== ownerZoneId || !milano) return;
      setCity(milano);
      setSelectedComuni(prev => !city && prev && prev.length > 0 ? prev : [milano]);
      return;
    }
    const normalizedParent = normalizeTerritoryName(normalizeMunicipalityName(parentComune));
    const knownCity = GEO_DATA.find(g => normalizeTerritoryName(normalizeMunicipalityName(g.name || g.label || "")) === normalizedParent) || null;
    const pointCity = knownCity || {
      id: `manual_${normalizeMunicipalityName(parentComune).replace(/\s+/g, "_")}`,
      name: parentComune,
      label: parentComune,
      lat,
      lng
    };
    setCity(pointCity);
    setSelectedComuni([pointCity]);
  }
  async function selectAddressPointInMilano(pointLabel, point) {
    const ownerZoneId = activeZoneIdRef.current;
    const submittedSearch = search;
    const revision = ++milanoSelectionRevisionRef.current;
    const isCurrentSelection = () => activeZoneIdRef.current === ownerZoneId && milanoSelectionRevisionRef.current === revision && currentGeocodeSearchRef.current === submittedSearch;
    try {
      const milano = await resolveMilanoCity();
      // Reject a late result even after PV1 -> PV2 -> PV1.
      if (!isCurrentSelection()) return;
      if (!milano) {
        debugStep2Warn("[ADDRESS_POINT_MILANO_RESOLVE_FAILED]", {
          pointLabel
        });
        return;
      }
      const hasValidCoordinates = point && Number.isFinite(Number(point.lat)) && Number.isFinite(Number(point.lng));
      const isParentMilano = point?.parentComune === "Milano" || isGeocoderResultInMilanoComune(point);
      const isComuneDiverso = point?.placeType === "place" || point && normalizeMunicipalityName(point.city || point.comune || "") && normalizeMunicipalityName(point.city || point.comune || "") !== "milano";
      const exactCivicMatches = matchesRequestedCivic(search, point);
      if (!hasValidCoordinates || !isParentMilano || isComuneDiverso || !exactCivicMatches) {
        setAddressSearchError("Indirizzo o numero civico non confermato. Seleziona un risultato esatto oppure un punto manuale sulla mappa.");
        setSelectedSearchPoint(null);
        logAddressVsMunicipalityDebug(pointLabel || search, city, null, null, true, !hasValidCoordinates ? "invalid_coordinates" : !isParentMilano ? "not_in_milano" : "different_municipality", pointLabel, "address", null);
        if (import.meta.env.DEV) {
          console.log("[STEP2_ADDRESS_VALIDATION]", {
            inputValue: pointLabel || search,
            searchIntent: detectSearchIntent(pointLabel || search),
            rawResultsCount: geocodeSuggestions.length,
            validMilanoAddressResultsCount: 0,
            rejectedResults: geocodeSuggestions.map(r => ({
              name: r.name,
              fullName: r.fullName,
              type: r.placeType || r.type,
              lat: r.lat,
              lng: r.lng,
              reason: !hasValidCoordinates ? "invalid_coordinates" : !isParentMilano ? "not_in_milano" : "different_municipality"
            })),
            selectedSearchPoint: null,
            addressSearchError: "Indirizzo non trovato a Milano. Controlla il nome della via oppure scegli un punto sulla mappa."
          });
        }
        return;
      }
      setCity(milano);
      setSelectedComuni([milano]);
      setSearch(pointLabel);
      setDropOpen(false);
      setPendingAddMunicipality(false);
      setSelected([]);
      setCoverageDecision(null);
      setCoverageStrategy(null);
      setPartialCoverageConfirmed(false);
      setRadiusSelectionConfirmed(false);
      setNilManualMode(false);
      setPendingNilPreselectName(null);
      setAddressFullCoverageConfirmed(false);
      setAddressSearchError("");
      const sp = {
        label: pointLabel,
        lat: Number(point.lat),
        lng: Number(point.lng),
        type: "address",
        parentComune: "Milano",
        street: point.street || point.address?.road || null,
        houseNumber: point.houseNumber || point.address?.house_number || null,
        postcode: point.postcode || point.address?.postcode || null,
        city: "Milano",
        province: point.province || null,
        providerPlaceId: point.id || null,
        precision: point.placeType || point.type || "address"
      };
      setSelectedSearchPoint(sp);
      // Il nuovo punto ha coordinate valide (verificate sopra via
      // hasValidCoordinates): a differenza di switchToRadiusMode()/
      // updateActiveRadius(), questo handler non re-confermava mai il
      // raggio per il punto appena selezionato, lasciando
      // radiusSelectionConfirmed bloccato sul `false` impostato 2 righe
      // sopra — il gate Step2→3 restava perennemente su "Seleziona una
      // modalità di copertura" per Raggio+indirizzo (Comune/CAP non sono
      // toccati: la loro hasConfirmedCoverageMode non dipende da questo flag).
      setRadiusSelectionConfirmed(Number(radius || 3) > 0);
      // Contesto indirizzo PERSISTENTE della Zona (nearestNil* completati poi
      // da un effetto quando containingNil si risolve).
      persistCoverageAddress({ label: pointLabel, lat: sp.lat, lng: sp.lng, municipality: "Milano" });
      logAddressVsMunicipalityDebug(pointLabel || search, city, milano, sp, true, "selected_milano_address_point", pointLabel, "address", "Milano");
      if (import.meta.env.DEV) {
        console.log("[STEP2_ADDRESS_VALIDATION]", {
          inputValue: pointLabel || search,
          searchIntent: detectSearchIntent(pointLabel || search),
          rawResultsCount: geocodeSuggestions.length,
          validMilanoAddressResultsCount: 1,
          rejectedResults: [],
          selectedSearchPoint: {
            label: pointLabel,
            lat: Number(point.lat),
            lng: Number(point.lng),
            type: "address",
            parentComune: "Milano"
          },
          addressSearchError: ""
        });
        console.log("[STEP2_SEARCH_SELECTION_DEBUG]", {
          inputValue: search,
          detectedSearchIntent: "address",
          selectedResultName: pointLabel,
          selectedResultType: "address",
          parentComune: "Milano",
          selectedComune: "Milano",
          selectedAddressPoint: point,
          radiusCenterSource: "address",
          blockedReason: null
        });
      }
    } catch (e) {
      debugStep2Warn("[ADDRESS_POINT_MILANO_RESOLVE_ERROR]", e);
    }
  }
  async function selectMilanoAsNil(nilName, nilPoint = null) {
    const ownerZoneId = activeZoneIdRef.current;
    const revision = ++milanoSelectionRevisionRef.current;
    try {
      const milano = await resolveMilanoCity();
      if (activeZoneIdRef.current !== ownerZoneId || milanoSelectionRevisionRef.current !== revision) return;
      if (!milano) {
        debugStep2Warn("[NIL_SUGGESTION_MILANO_RESOLVE_FAILED]", {
          nilName
        });
        return;
      }
      setCity(milano);
      setSelectedComuni([milano]);
      setSearch("Milano");
      setDropOpen(false);
      setPendingAddMunicipality(false);
      setSelected([]);
      setCoverageDecision(null);
      setCoverageStrategy(null);
      setPartialCoverageConfirmed(false);
      setRadiusSelectionConfirmed(false);
      setNilManualMode(true);
      setAddressSearchError("");
      setPendingNilPreselectName(nilName);
      // Il punto cercato (coordinate del quartiere dal geocoder) diventa il
      // centro preferito della modalità Raggio: "Milano via Brera" → il
      // cerchio parte da Brera, non dal centroide di Milano.
      if (nilPoint && Number.isFinite(Number(nilPoint.lat)) && Number.isFinite(Number(nilPoint.lng))) {
        setSelectedSearchPoint({
          label: `${nilName}, Milano`,
          lat: Number(nilPoint.lat),
          lng: Number(nilPoint.lng),
          type: "nil",
          parentComune: "Milano"
        });
      }
      debugStep2Log("[NIL_SUGGESTION_SELECTED_AS_NIL]", {
        nilName,
        nilPoint
      });
    } catch (e) {
      debugStep2Warn("[NIL_SUGGESTION_MILANO_RESOLVE_ERROR]", e);
    }
  }
  const thVals = activeLay ? zonesInRadius.map(z => z[activeLay.field]).filter(v => v != null) : [];
  const thMin = thVals.length ? Math.min(...thVals) : 0;
  const thMax = thVals.length ? Math.max(...thVals) : 1;
  function zoneColor(z) {
    return activeLay ? thColor(z[activeLay.field], thMin, thMax, activeLay.lo, activeLay.hi) : col + "88";
  }
  const localProj = city ? (lat, lng) => ({
    x: MW / 2 + (lng - city.lng) * SCALE_X,
    y: MH / 2 - (lat - city.lat) * SCALE_Y
  }) : s2proj;
  const center = city ? localProj(city.lat, city.lng) : {
    x: MW / 2,
    y: MH / 2
  };
  const rPx = kmToPx(radius);
  const businessMapZones = isBusinessStep2 ? zonesInRadius.map(z => ({
    ...z,
    businessScore: businessZoneScore(z),
    clusterRows: businessRows([z], targetBusinessMeta)
  })).sort((a, b) => businessZoneScore(b) - businessZoneScore(a)) : [];
  const liveNonResidentialRequirement = svcType === "h2h" && configuredH2HCapacity > 0 ? configuredH2HCapacity : svcType === "h2h" && selectedOperationalPois.length > 0 ? selectedOperationalPois.reduce((total, point) => total + Math.round(Math.max(1, Number(point.serviceDurationHours || serviceDurationForStep2)) * H2H_FLYERS_PER_PROMOTER_HOUR), 0) : svcType === "h2h" && step1OperationalPoints.length > 0 ? step1OperationalPoints.every(point => Number.isFinite(Number(point.assignedQuantity))) ? step1OperationalPoints.reduce((total, point) => total + Number(point.assignedQuantity), 0) : null : svcType === "b2b" ? businessMaterialPlan?.materialsRequired ?? null : null;
  const recommendedFlyersForSelection = isResidentialStep2 ? selZones.reduce((a, z) => a + getZoneFullCoverageFlyers(z), 0) : liveNonResidentialRequirement;
  const availableNils = isNilAnalysis ? (Array.isArray(apiData?.nil_breakdown) && apiData.nil_breakdown.length > 0 ? apiData.nil_breakdown : (Array.isArray(allZones) ? allZones : []).filter(z => z.isNil || z.territoryLevel === "nil" || isNilAnalysis)).map(z => ({
    code: z.nilCode || z.nil_code || z.id,
    name: z.name
  })) : [];
  const containingNil = addressPreviewNilZones?.main ? {
    code: addressPreviewNilZones.main.id || addressPreviewNilZones.main.nilCode,
    name: addressPreviewNilZones.main.name
  } : hasUnconfirmedAddressPoint && Array.isArray(zonesInRadius) && zonesInRadius.length === 1 ? {
    code: zonesInRadius[0].nilCode || zonesInRadius[0].nil_code || zonesInRadius[0].id,
    name: zonesInRadius[0].name
  } : null;
  // Completa il contesto indirizzo persistente con la NIL vicina (BRUZZANO)
  // appena disponibile, cosi' "torna a NIL" la puo' ripristinare senza
  // rifare la ricerca. Non riscrive lat/lng/label gia' salvati.
  useEffect(() => {
    if (!containingNil?.name) return;
    // ISOLAMENTO PV: NIL vicina solo da un'analisi del PV attivo.
    if (!analysisOwnedByActiveZone) return;
    if (coverageAddress?.nearestNilName === containingNil.name && coverageAddress?.nearestNilId === (containingNil.code || null)) return;
    if (!coverageAddress?.lat && !selectedSearchPoint?.lat) return;
    persistCoverageAddress({ nearestNilId: containingNil.code || null, nearestNilName: containingNil.name });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [containingNil?.name, containingNil?.code]);
  const intersectedNils = isNilAnalysis && areaMode === "radius" ? (zonesInRadius || []).filter(z => z.isNil || z.territoryLevel === "nil").map(z => ({
    code: z.nilCode || z.nil_code || z.id,
    name: z.name
  })) : [];
  const intersectedExternalComuni = isNilAnalysis && areaMode === "radius" ? (zonesInRadius || []).filter(z => !z.isNil && z.territoryLevel !== "nil") : [];
  const selectedNils = isNilAnalysis ? hasUnconfirmedAddressPoint ? [] : areaMode === "custom_zone" || nilManualMode ? (selZones || []).filter(z => z.isNil || z.territoryLevel === "nil").map(z => ({
    code: z.nilCode || z.nil_code || z.id,
    name: z.name
  })) : areaMode === "radius" ? intersectedNils : isComuneMode && !hasUnconfirmedAddressPoint ? availableNils : [] : [];
  const manualFlyersNumber = Number(manualFlyers);
  const finalFlyers = resolveAssignedQuantity({
    insertedQuantity: availableFlyers || flyerQuantityFromStep1,
    recommendedQuantity: recommendedFlyersForSelection,
    manualQuantity: manualFlyersNumber,
    decision: coverageDecision
  });
  const allocationFlyers = Math.max(0, Math.round(Number(finalFlyers || availableFlyers || flyerQuantityFromStep1 || 0)));
  const doorCoverage = isResidentialStep2 ? computeDoorToDoorCoverage({
    insertedFlyers: allocationFlyers,
    selectedZones: selZones
  }) : null;
  const totalCapacity = recommendedFlyersForSelection;
  const requiredFlyers = recommendedFlyersForSelection;
  const isPartial = isResidentialStep2 ? allocationFlyers < requiredFlyers : allocationFlyers < requiredFlyers;

  // Surplus (business/UX layer only — does not touch families/coverage calc):
  // quantity > recommendedFlyers with 100% municipality coverage. !isPartial already
  // implies flyerQuantityFromStep1 >= requiredFlyers, so this only adds the ">" case.
  // Esteso alla modalita' Quartieri (NIL manuale, searchMode "address"): li' il
  // residuo esiste ugualmente e non deve sparire in silenzio (ticket residuo).
  const hasSurplus = isResidentialStep2 && (searchMode === "municipality" || nilManualMode && isNilAnalysis) && !isPartial && requiredFlyers > 0 && flyerQuantityFromStep1 > requiredFlyers;
  const surplusFlyers = hasSurplus ? flyerQuantityFromStep1 - requiredFlyers : 0;
  useEffect(() => {
    if (hasSurplus) {
      debugStep2Log("[STEP2_SURPLUS_DETECTED]", {
        city: city?.name,
        inserted: flyerQuantityFromStep1,
        recommended: requiredFlyers
      });
      debugStep2Log("[STEP2_SURPLUS_AMOUNT]", surplusFlyers);
    }
  }, [hasSurplus, surplusFlyers, city?.name, flyerQuantityFromStep1, requiredFlyers]);
  let remainingForAuto = allocationFlyers;
  // Modalità "Priorità" (solo Comuni): stesso algoritmo greedy di "auto",
  // applicato all'ordine scelto dall'utente (comuniPriorityOrder) invece
  // dell'ordine naturale di selZones. Le zone non ancora ordinate vanno in
  // coda, nell'ordine originale.
  let priorityAssignedById = null;
  if (allocationMode === "priority") {
    const orderIndex = new Map(comuniPriorityOrder.map((id, i) => [id, i]));
    const priorityOrderedZones = [...selZones].sort((a, b) => {
      const ia = orderIndex.has(a.id) ? orderIndex.get(a.id) : Infinity;
      const ib = orderIndex.has(b.id) ? orderIndex.get(b.id) : Infinity;
      return ia - ib;
    });
    priorityAssignedById = new Map();
    let remainingForPriority = allocationFlyers;
    for (const z of priorityOrderedZones) {
      const req = isResidentialStep2 ? getZoneFullCoverageFlyers(z) : selZones.length === 1 ? requiredFlyers : zCap(z);
      const assigned = Math.min(req, remainingForPriority);
      remainingForPriority -= assigned;
      priorityAssignedById.set(z.id, assigned);
    }
  }
  let zonesAllocation = selZones.map((z, index) => {
    const req = isResidentialStep2 ? getZoneFullCoverageFlyers(z) : selZones.length === 1 ? requiredFlyers : zCap(z);
    let assigned = 0;
    if (allocationMode === "auto") {
      assigned = Math.min(req, remainingForAuto);
      remainingForAuto -= assigned;
    } else if (allocationMode === "priority") {
      assigned = priorityAssignedById.get(z.id) || 0;
    } else {
      assigned = manualAssignments[z.id] || 0;
    }
    const zGeom = z.geometry || z.geometry_geojson || z.polygon_geojson || null;
    const zLat = Number.isFinite(Number(z.lat ?? z.centerLat)) ? Number(z.lat ?? z.centerLat) : (Number.isFinite(Number(selectedSearchPoint?.lat)) ? Number(selectedSearchPoint.lat) : (Number.isFinite(Number(city?.lat)) ? Number(city.lat) : null));
    const zLng = Number.isFinite(Number(z.lng ?? z.centerLng)) ? Number(z.lng ?? z.centerLng) : (Number.isFinite(Number(selectedSearchPoint?.lng)) ? Number(selectedSearchPoint.lng) : (Number.isFinite(Number(city?.lng)) ? Number(city.lng) : null));
    const zRadiusM = Number.isFinite(Number(z.radius_m ?? z.radiusM)) ? Number(z.radius_m ?? z.radiusM) : (Number.isFinite(Number(radiusKm)) ? Math.round(Number(radiusKm) * 1000) : null);
    const isNilZone = Boolean(z.isNil || z.territoryLevel === "nil");
    const zType = z.territory_type || (isNilZone ? "nil" : ((zRadiusM && zRadiusM > 0) || (isRadiusMode && radiusKm > 0) ? "radius" : "comune"));

    return {
      id: z.id,
      name: z.name,
      requiredFlyers: req,
      assignedFlyers: assigned,
      coveragePercent: req > 0 ? Math.round(assigned / req * 100) : 0,
      allocationStatus: assigned >= req ? "full" : assigned > 0 ? "partial" : "none",
      priorityRank: index + 1,
      geometry: zGeom,
      polygon_geojson: zGeom,
      lat: zLat,
      lng: zLng,
      centerLat: zLat,
      centerLng: zLng,
      radius_m: zRadiusM,
      isNil: isNilZone,
      nilCode: z.nilCode || z.nil_code || null,
      municipality_code: z.municipality_code || z.comune_code || null,
      familiesTotal: Number.isFinite(Number(z.familiesTotal)) && Number(z.familiesTotal) > 0 ? Number(z.familiesTotal) : null,
      familiesInRadius: Number.isFinite(Number(z.familiesInRadius)) ? Number(z.familiesInRadius) : null,
      densita: Number.isFinite(Number(z.densita)) ? Number(z.densita) : null,
      territory_type: zType,
      // NIL belongs to Milano even when the PV starts in another municipality.
      // The active city is NOT necessarily the NIL's parent (e.g. Pero 3 km).
      parent_municipality: isNilZone ? 'Milano' : z.parent_municipality || city?.name || (typeof data.comune === "string" ? data.comune : null) || null,
      address_label: z.address_label || selectedSearchPoint?.label || null,
    };
  });
  // Keep the scenario quantity reconcilable with the zone allocation. When all
  // requirements are already full, the extra copies stay assigned to the first
  // priority zone as explicit operational surplus; coverage remains capped at 100%.
  if ((allocationMode === "auto" || allocationMode === "priority") && zonesAllocation.length > 0) {
    const allocated = zonesAllocation.reduce((sum, zone) => sum + zone.assignedFlyers, 0);
    const surplusToAssign = Math.max(0, allocationFlyers - allocated);
    if (surplusToAssign > 0) {
      zonesAllocation = zonesAllocation.map((zone, index) => index === 0 ? {
        ...zone,
        assignedFlyers: zone.assignedFlyers + surplusToAssign,
        coveragePercent: zone.requiredFlyers > 0 ? 100 : 0,
        allocationStatus: zone.requiredFlyers > 0 ? "full" : zone.allocationStatus,
        surplusFlyers: surplusToAssign
      } : zone);
    }
  }
  // Stato copertura per comune/NIL, stessa soglia della legenda (getCoverageStatus,
  // ≥90% coperto / >0% parziale / 0% non_coperto) — passato alla mappa così i
  // poligoni usano ESATTAMENTE gli stessi colori della legenda sotto la mappa.
  // zonesAllocation è ricreato a ogni render (const inline): per non far
  // ridisegnare i layer Leaflet ad ogni render React, i memo derivati usano
  // una chiave serializzata stabile basata sui soli parametri di stato/allocazione.
  const zonesAllocationKey = JSON.stringify(zonesAllocation.map(a => ({
    id: a.id,
    assignedFlyers: a.assignedFlyers,
    requiredFlyers: a.requiredFlyers,
    coveragePercent: a.coveragePercent,
    allocationStatus: a.allocationStatus,
  })));
  // Dati allocazione per i tooltip mappa (famiglie/volantini assegnati/
  // consigliati/stato per zona) — stessa fonte di zoneCoverageById.
  const zoneAllocationById = useMemo(() => {
    const map = {};
    zonesAllocation.forEach(a => {
      map[a.id] = {
        assignedFlyers: a.assignedFlyers,
        requiredFlyers: a.requiredFlyers,
        coveragePercent: a.coveragePercent,
        status: getCoverageStatus(a.coveragePercent),
        priorityRank: a.priorityRank
      };
    });
    return map;
  }, [zonesAllocationKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const zoneCoverageById = useMemo(() => {
    const map = {};
    zonesAllocation.forEach(a => {
      map[a.id] = getCoverageStatus(a.coveragePercent);
    });
    return map;
  }, [zonesAllocation]);
  const totalAssigned = zonesAllocation.reduce((a, v) => a + v.assignedFlyers, 0);
  const assignedFlyersTotal = Math.round(Number(totalAssigned || 0));
  const finalFlyersRounded = Math.round(Number(finalFlyers || 0));
  const hasUsableAllocationData = isResidentialStep2 ? selZones.some(zone => !zone?.isFallback && Number(zone?.families || 0) > 0 && getZoneFullCoverageFlyers(zone) > 0) : isMovementStep2 ? selectedOperationalPois.length > 0 || step1OperationalPoints.length > 0 : selectedOperationalPois.length > 0;
  const allocationStatus = hasUsableAllocationData && assignedFlyersTotal === finalFlyersRounded ? "success" : "pending";
  // Keep the displayed Step 1 quantity (even the initial 10.000 placeholder)
  // until the customer explicitly chooses "Mantieni", "Adatta" or manual.
  // A recommended quantity is advice, not permission to change the order.
  // ── RESIDUO NIL (ticket "residuo non allocato") ───────────────────────────
  // Nessuna nuova formula: il residuo e' quanto della quantita' NON copre il
  // fabbisogno pieno delle NIL selezionate, letto da zonesAllocation (stessa
  // fonte di mappa/riepilogo). Con "secondo passaggio" l'eccedenza resta sulla
  // prima zona come extra operativo dichiarato, quindi non e' "non assegnata".
  const globalNilZones = useMemo(() => (zonesInRadius || []).filter(z => z && (z.isNil || z.territoryLevel === "nil" || z.nilCode || z.nil_code)), [zonesInRadius]);
  const nilResidualContext = isResidentialStep2 && isNilAnalysis && (hasUnconfirmedAddressPoint || nilManualMode) && selZones.length > 0 && selZones.length < globalNilZones.length;
  const residualCoveredTotal = zonesAllocation.reduce((sum, a) => sum + Math.min(Number(a.assignedFlyers || 0), Number(a.requiredFlyers || 0)), 0);
  const residualUnassigned = nilResidualContext && coverageStrategy !== "residual_second_pass" ? Math.max(0, Math.round(allocationFlyers - residualCoveredTotal)) : 0;
  const residualDecisionPending = nilResidualContext && residualUnassigned > 0;
  const nilResidualProposal = useMemo(() => {
    if (!nilResidualContext || residualUnassigned <= 0 || !selZones[0]) return null;
    const coordsOf = z => {
      const la = Number(z?.lat), ln = Number(z?.lng);
      if (Number.isFinite(la) && Number.isFinite(ln)) return { lat: la, lng: ln };
      const g = pickRealComuneGeometry(z);
      return g ? geoJsonApproxCentroid(g) : null;
    };
    const anchor = coordsOf(selZones[0]);
    if (!anchor) return null;
    const pickedIds = new Set(selZones.map(z => z.id));
    let best = null;
    for (const z of globalNilZones) {
      if (pickedIds.has(z.id) || !(Number(z.families) > 0)) continue;
      const c = coordsOf(z);
      if (!c) continue;
      const d = haversineKm(anchor.lat, anchor.lng, c.lat, c.lng);
      if (!best || d < best.d) best = { z, d };
    }
    if (!best) return null;
    const need = getZoneFullCoverageFlyers(best.z);
    const allocated = Math.min(residualUnassigned, need);
    return {
      id: best.z.id,
      name: best.z.name,
      need,
      allocated,
      coveragePct: need > 0 ? Math.round(allocated / need * 100) : 0,
      missing: Math.max(0, need - allocated)
    };
  }, [nilResidualContext, residualUnassigned, selZones, globalNilZones]);
  // Scelta esplicita del cliente su dove vanno i volantini residui. Conferma
  // anche la modalita' Quartieri (era il "Seleziona una modalita' di copertura"
  // ancora aperto nella sidebar) e usa SOLO lo stato canonico `selected`.
  function chooseResidualStrategy(kind) {
    const anchorId = selZones[0]?.id;
    if (!anchorId) return;
    if (!nilManualMode) switchToNilMode();
    const nextSelected = kind === "residual_auto" && nilResidualProposal ? [anchorId, nilResidualProposal.id] : [anchorId];
    setSelected(nextSelected);
    setPendingNilPreselectName(null);
    setAllocationMode("auto");
    setManualFlyers("");
    setManualAssignments({});
    setCoverageStrategy(kind);
    setCoverageDecision("keepCurrent");
    setPartialCoverageConfirmed(true);
  }
  // Toggle NIL condiviso da mappa e ricerca: stesso `selected` della lista.
  // Se la selezione e' ancora solo l'anteprima indirizzo (selected vuoto) parte
  // dalle zone correnti, cosi' la NIL di partenza non viene persa.
  function toggleNilZone(zoneId) {
    if (String(zoneId).startsWith("cap_")) {
      toggleZone(zoneId);
      return;
    }
    if (coverageDecision !== "keepCurrent") {
      setCoverageDecision(null);
      setCoverageStrategy(null);
    }
    setSelected(prev => {
      const base = prev.length ? prev : nilManualMode ? [] : selZones.map(z => z.id);
      if (base.includes(zoneId)) {
        const next = base.filter(x => x !== zoneId);
        return nilManualMode ? next : next.length ? next : base;
      }
      return [...base, zoneId];
    });
    if (!nilManualMode) setNilManualMode(true);
  }
  // La mappa Leaflet ridisegna i layer solo quando cambiano i suoi dati, non
  // quando cambia l'identita' della callback: il wrapper stabile legge sempre
  // l'ultima toggleNilZone (niente closure obsolete).
  const toggleNilZoneRef = useRef(null);
  toggleNilZoneRef.current = toggleNilZone;
  const toggleNilZoneStable = useCallback(zoneId => toggleNilZoneRef.current?.(zoneId), []);
  useEffect(() => {
    if (coverageStrategy === "residual_auto" && nilResidualContext && residualUnassigned > 0) setCoverageStrategy(null);
  }, [coverageStrategy, nilResidualContext, residualUnassigned]);
  const isInvalid = allocationMode === "manual" && totalAssigned > allocationFlyers;
  const isCoverageDecisionValid = coverageDecision === "keepCurrent" ? Number(availableFlyers) > 0 && finalFlyersRounded === Math.round(Number(availableFlyers)) : coverageDecision === "useRecommended" ? Number(requiredFlyers) > 0 && finalFlyersRounded === Math.round(Number(requiredFlyers)) : coverageDecision === "manual" ? Number.isFinite(manualFlyersNumber) && manualFlyersNumber > 0 && assignedFlyersTotal === finalFlyersRounded : false;
  useEffect(() => {
    if (!data.activeZoneId || !Array.isArray(data.campaignZones)) return;
    if (localZoneId !== data.activeZoneId) return;
    // ISOLAMENTO PV: allocazione/quantita' solo da un'analisi del PV attivo.
    if (!analysisOwnedByActiveZone) return;
    // Stessa guardia: nessuna allocazione derivata dai dati della zona precedente.
    if (!city && searchMode !== "cap" && data.campaignZones.length > 1) return;
    // Valori calcolati per QUESTO PV: se nel frattempo e' stato attivato un
    // altro PV (cambi rapidi), l'aggiornamento non va applicato a quello.
    const ownerZoneId = data.activeZoneId;
    setData(prev => {
      if (prev.activeZoneId !== ownerZoneId) return prev;
      const zones = Array.isArray(prev.campaignZones) ? prev.campaignZones : [];
      const zoneIndex = zones.findIndex(z => z.id === ownerZoneId);
      if (zoneIndex === -1) return prev;
      const currentZone = zones[zoneIndex];
      const nextCalculationStatus = !hasUsableAllocationData && (selZones.length > 0 || Boolean(city)) ? "unavailable" : allocationStatus === "success" ? "success" : "pending";
      const changed = currentZone.coverageMode !== coverageMode || currentZone.coverageDecision !== coverageDecision || Number(currentZone.availableFlyers || 0) !== Number(availableFlyers || 0) || Number(currentZone.recommendedFlyers || currentZone.recommended_flyers || 0) !== Number(requiredFlyers || 0) || Number(currentZone.manualFlyers || 0) !== Number(manualFlyersNumber || 0) || Number(currentZone.finalFlyers || 0) !== Number(finalFlyersRounded || 0) || currentZone.calculationStatus !== nextCalculationStatus || JSON.stringify(currentZone.allocation || currentZone.zonesAllocation || []) !== JSON.stringify(zonesAllocation);
      if (!changed) return prev;
      const nextZones = [...zones];
      nextZones[zoneIndex] = {
        ...currentZone,
        assigned_flyers: finalFlyersRounded,
        recommended_flyers: requiredFlyers,
        coverageMode,
        coverageDecision,
        availableFlyers,
        recommendedFlyers: requiredFlyers,
        manualFlyers: coverageDecision === "manual" ? manualFlyersNumber : null,
        finalFlyers: finalFlyersRounded,
        allocation: zonesAllocation,
        zonesAllocation,
        calculationStatus: nextCalculationStatus
      };
      return {
        ...prev,
        campaignZones: nextZones,
        coverageMode,
        coverageDecision,
        availableFlyers,
        recommendedFlyers: requiredFlyers,
        manualFlyers: coverageDecision === "manual" ? manualFlyersNumber : null,
        finalFlyers: finalFlyersRounded,
        calculationStatus: nextCalculationStatus
      };
    });
  }, [data.activeZoneId, localZoneId, analysisOwnedByActiveZone, coverageMode, coverageDecision, availableFlyers, requiredFlyers, manualFlyersNumber, finalFlyersRounded, allocationStatus, hasUsableAllocationData, zonesAllocationKey]);
  // A quantity decided in Step 2 is the customer's choice from then on.
  function markQuantityChosenByCustomer() {
    if (data.quantitySource !== "customer") setData(prev => ({ ...prev, quantitySource: "customer" }));
  }
  function updateManual(id, val) {
    const num = parseInt(val) || 0;
    markQuantityChosenByCustomer();
    setAllocationMode("manual");
    setCoverageDecision("manual");
    setManualAssignments(prev => {
      const next = {
        ...prev,
        [id]: num
      };
      const nextTotal = Object.values(next).reduce((sum, value) => sum + (parseInt(value) || 0), 0);
      setManualFlyers(nextTotal || "");
      return next;
    });
  }
  function buildAutoAssignmentsForQuantity(quantity) {
    let remaining = Math.max(0, Math.round(Number(quantity) || 0));
    const next = {};
    selZones.forEach(z => {
      const req = isResidentialStep2 ? getZoneFullCoverageFlyers(z) : zCap(z);
      const assigned = Math.min(req, remaining);
      remaining -= assigned;
      next[z.id] = assigned;
    });
    return next;
  }
  function selectCoverageQuantityDecision(nextDecision) {
    const normalized = normalizeCoverageDecision(nextDecision);
    markQuantityChosenByCustomer();
    setCoverageDecision(normalized);
    setPartialCoverageConfirmed(normalized === "keepCurrent");
    if (normalized === "keepCurrent" || normalized === "useRecommended") {
      setAllocationMode("auto");
      setManualFlyers("");
      setManualAssignments({});
      return;
    }
    if (normalized === "manual") {
      const initialManualFlyers = Number(manualFlyers || allocationFlyers || availableFlyers || flyerQuantityFromStep1 || 0);
      setAllocationMode("auto");
      setManualFlyers(initialManualFlyers > 0 ? initialManualFlyers : "");
      setManualAssignments({});
    }
  }
  function updateManualFlyersQuantity(value) {
    const num = parseInt(value, 10);
    markQuantityChosenByCustomer();
    setCoverageDecision("manual");
    setAllocationMode("auto");
    if (!Number.isFinite(num) || num <= 0) {
      setManualFlyers(value);
      setManualAssignments({});
      return;
    }
    setManualFlyers(num);
    setManualAssignments({});
  }

  // Riordina un comune nella modalità "Priorità" (solo modalità Comuni).
  // Se comuniPriorityOrder è ancora vuoto, lo inizializza dall'ordine
  // corrente delle zone selezionate al primo utilizzo.
  function movePriorityZone(id, direction) {
    setComuniPriorityOrder(prev => {
      const order = prev.length ? [...prev] : selZones.map(z => z.id);
      const idx = order.indexOf(id);
      if (idx < 0) return order;
      const swapWith = idx + direction;
      if (swapWith < 0 || swapWith >= order.length) return order;
      [order[idx], order[swapWith]] = [order[swapWith], order[idx]];
      return order;
    });
  }
  function handleNext() {
    if (!canContinueCalendar) {
      debugStep2Warn("[STEP2_CONTINUE_BLOCKED_INVALID_COVERAGE]", {
        isCoverageConfigurationValid,
        isCoverageDecisionValid,
        allocationStatus,
        assignedFlyersTotal,
        finalFlyers: finalFlyersRounded,
        coverageStatusReason: step2ViewModel?.coverageStatusReason,
        areaMode,
        coverageMode,
        searchMode,
        families: serviceKpis?.families,
        recommendedFlyers: requiredFlyers,
        radiusSelectionConfirmed
      });
      return;
    }
    const isCapMode = searchMode === "cap";
    const canonicalPayload = buildStep2ToStep3Payload(step2TruthModel);
    const finalFlyerQuantity = step2TruthModel.quantity.current;
    const finalZonesAllocation = step2TruthModel.allocation.rows;
    const finalServiceKpis = canonicalPayload.serviceKpis;
    // Difensivo: non propagare a Step 4 un coverageStrategy residuo di una
    // configurazione precedente (es. "expand_area" scelto per un altro
    // comune). Valido solo se la situazione di surplus è ancora quella
    // corrente per il comune/raggio appena confermato.
    const finalCoverageStrategy = hasSurplus ? coverageStrategy : null;
    setData(prev => ({
      ...prev,
      ...canonicalPayload,
      campaignZones: Array.isArray(prev.campaignZones) ? prev.campaignZones.map(zone => zone.id === prev.activeZoneId ? {
        ...zone,
        assigned_flyers: finalFlyerQuantity,
        recommended_flyers: requiredFlyers,
        coverageMode,
        coverageDecision,
        coverageStrategy: finalCoverageStrategy,
        availableFlyers,
        manualFlyers: coverageDecision === "manual" ? manualFlyersNumber : null,
        finalFlyers: finalFlyerQuantity,
        allocation: finalZonesAllocation,
        calculationStatus: "success",
        selected: isCapMode ? [] : selZones.map(z => z.id),
        selectedComuni: isCapMode ? [] : selectedMunicipalitySummary,
        selectedMunicipalities: isCapMode ? [] : selectedMunicipalitySummary,
        selectedSearchPoint,
        addressLabel: selectedSearchPoint?.label || null,
        coordinates: selectedSearchPoint ? {
          lat: selectedSearchPoint.lat,
          lng: selectedSearchPoint.lng
        } : city ? {
          lat: city.lat,
          lng: city.lng
        } : null,
        radiusKm,
        intersectedNils,
        selectedNils,
        selectedNil: selectedNils,
        zonesAllocation: finalZonesAllocation,
        serviceKpis: finalServiceKpis,
        operationalPoints: step1OperationalPoints,
        promoterAssignments: isBusinessStep2 ? [] : operatorSchedules,
        promoterCount: isBusinessStep2 ? null : operatorCountForPoiAssignment,
        serviceDurationHours: serviceDurationForStep2,
        h2hEstimatedCapacity: operatorSchedules.reduce((total, schedule) => total + Math.max(1, Number(schedule.serviceDurationHours || serviceDurationForStep2)) * H2H_FLYERS_PER_PROMOTER_HOUR, 0),
        poiAssignments,
        selectedOperationalPois,
        totalAssigned: step2TruthModel.quantity.allocatedQuantity,
        coverageStatus: step2TruthModel.quantity.shortage > 0 ? "partial" : "sufficient",
        searchMode,
        nilManualMode,
        addressFullCoverageConfirmed,
        kpiSnapshot: activeZoneKpiSnapshot,
        readyForQuote: true
      } : zone) : prev.campaignZones,
      qty: finalFlyerQuantity,
      flyerQuantity: finalFlyerQuantity,
      flyerQuantityFromStep1: flyerQuantityFromStep1,
      insertedFlyersOriginal: flyerQuantityFromStep1,
      originalFlyerQuantity: flyerQuantityFromStep1,
      assignedFlyers: finalFlyerQuantity,
      zones: isCapMode ? [] : selZones.map(z => z.id),
      selectedCaps,
      capDataMap,
      searchMode,
      areaMode: isCapMode ? "cap" : areaMode,
      analysisLevel: isCapMode ? "cap" : activeAnalysisLevel,
      capAnalysis: isCapMode ? selectedCaps.map(cap => capDataMap[cap]).filter(Boolean) : [],
      nearbyAreasExplicitlyAdded: false,
      coverageMode,
      availableFlyers,
      manualFlyers: coverageDecision === "manual" ? manualFlyersNumber : null,
      finalFlyers: finalFlyerQuantity,
      calculationStatus: "success",
      selectedComuni: isCapMode ? [] : selectedMunicipalitySummary,
      selectedSearchPoint,
      addressLabel: selectedSearchPoint?.label || null,
      coordinates: selectedSearchPoint ? {
        lat: selectedSearchPoint.lat,
        lng: selectedSearchPoint.lng
      } : city ? {
        lat: city.lat,
        lng: city.lng
      } : null,
      radiusKm,
      intersectedNils,
      selectedNils,
      selectedNil: selectedNils,
      selectedMunicipalities: isCapMode ? [] : selectedMunicipalitySummary,
      cityName: isCapMode ? selectedCaps.length === 1 ? `CAP ${selectedCaps[0]}` : `${selectedCaps.length} CAP selezionati` : isMultiMunicipalitySelection ? selectedMunicipalityDisplayLabel : city?.label || city?.name || "",
      allocationMode,
      comuniPriorityOrder,
      coverageDecision,
      coverageStrategy: finalCoverageStrategy,
      surplusFlyers: step2TruthModel.quantity.surplus,
      manualAssignments,
      totalAssigned: step2TruthModel.quantity.allocatedQuantity,
      totalCapacity,
      isPartial: step2TruthModel.quantity.shortage > 0,
      requiredFlyers: canonicalPayload.requiredFlyers,
      operationalWaypoints,
      gpsPlannedPoints: operationalWaypoints,
      requiredTotalFlyers: canonicalPayload.requiredFlyers,
      fullCoverageFlyers: canonicalPayload.requiredFlyers,
      missingFlyers: canonicalPayload.missingFlyers,
      remainingFlyers: canonicalPayload.remainingFlyers,
      coverageStatus: step2TruthModel.quantity.shortage > 0 ? "partial" : "sufficient",
      zonesAllocation: finalZonesAllocation,
      serviceKpis: finalServiceKpis,
      operationalPoints: step1OperationalPoints,
      promoterAssignments: isBusinessStep2 ? [] : operatorSchedules,
      promoterCount: isBusinessStep2 ? null : operatorCountForPoiAssignment,
      businessOperatorCount: isBusinessStep2 ? businessOperationalPlan?.recommendedOperators : data.businessOperatorCount,
      businessMaterialPlan: canonicalPayload.businessMaterialPlan,
      businessOperationalPlan: isBusinessStep2 ? businessOperationalPlan : data.businessOperationalPlan,
      serviceDurationHours: serviceDurationForStep2,
      h2hEstimatedCapacity: operatorSchedules.reduce((total, schedule) => total + Math.max(1, Number(schedule.serviceDurationHours || serviceDurationForStep2)) * H2H_FLYERS_PER_PROMOTER_HOUR, 0),
      poiAssignments,
      selectedOperationalPois,
      radius,
      city,
      sources: confirmedStep2Sources,
      activeService: svcType,
      selectedService: svcType,
      // zonesInRadius include anche i NIL di Milano: non sono comuni distinti.
      // Il riepilogo territoriale sopra mostra la conta normalizzata, perciò
      // Step 3/4 devono ricevere esattamente la stessa unità di misura.
      comuniNelRaggio: areaMode === "radius" ? radiusMunicipalityRows.length : null,
      metadata: {
        omi: omiInfo,
        operational_waypoints: operationalWaypoints,
        analysis_level: activeAnalysisLevel,
        nil_unavailable: nilUnavailable
      }
    }));
    debugStep2Log("[STEP2_TO_STEP3_PAYLOAD]", canonicalPayload);
    onNext();
  }
  const coverageStatus = selZones.length === 0 && !isMovementStep2 && !isBusinessStep2 ? "empty" : isPartial ? "partial" : "sufficient";
  const remainingFlyers = isResidentialStep2 && doorCoverage ? doorCoverage.remainingFlyers : coverageStatus === "sufficient" ? flyerQuantityFromStep1 - requiredFlyers : 0;
  const canGo = searchMode === "cap" ? selectedCaps.length > 0 : isMovementStep2 ? pois.length > 0 ? selectedOperationalPois.length > 0 : step1OperationalPoints.length > 0 : isBusinessStep2 ? selectedOperationalPois.length > 0 : selZones.length > 0;
  const h2hMetrics = useMemo(() => {
    // Preferisce i POI real-time (Overpass via usePoi); usa i POI del backend come fallback.
    const poisForCalc = pois.length > 0 ? pois : backendPois;
    const m = getH2HMetrics(poisForCalc, transportState, radiusKm);
    // Se i POI vengono dal backend, integra i KPI scalari già aggregati lato server.
    if (isMovementStep2 && poisForCalc === backendPois && backendPois.length > 0 && apiData?.values) {
      const v = apiData.values;
      return {
        ...m,
        poi: v.poi_count ?? v.poi_rilevati ?? m.poi,
        tplStops: v.transit_points ?? v.transit_stops ?? m.tplStops,
        stations: v.transit_points ?? m.stations,
        metro: m.metro,
        universities: v.schools_events_count ?? v.schools_events ?? m.universities,
        localAttractors: m.localAttractors,
        transitTotal: v.transit_points ?? m.transitTotal,
        flowScore: v.potential_flow ?? v.flow_score ?? m.flowScore,
        hotspots: v.hotspot_count ?? m.hotspots,
        zones: m.clusters.length || v.hotspot_count || 0
      };
    }
    return m;
  }, [pois, backendPois, transportState, radiusKm, isMovementStep2, apiData]);
  const businessMetrics = useMemo(() => {
    const poisForCalc = pois.length > 0 ? pois : backendPois;
    const m = getVerifiedBusinessMetrics(poisForCalc, targetBusinessMeta, radiusKm);
    if (isBusinessStep2 && poisForCalc === backendPois && backendPois.length > 0 && apiData?.values) {
      const v = apiData.values;
      return {
        ...m,
        businesses: v.detected_activities ?? v.businesses ?? m.businesses,
        competitors: resolveVerifiedCompetitorCount(v),
        commercialDensity: v.commercial_density ?? m.commercialDensity,
        cdIdx: v.commercial_density_index ?? v.cdIdx ?? m.cdIdx,
        targetBusinesses: v.target_activities_count ?? v.target_businesses ?? m.targetBusinesses,
        clusters: m.clusterRows.length || v.cluster_count || 0
      };
    }
    return m;
  }, [pois, backendPois, targetBusinessMeta, radiusKm, isBusinessStep2, apiData]);
  const operationalWaypoints = useMemo(() => {
    if (isMovementStep2) {
      return h2hMetrics.clusters.slice(0, 24).map(point => ({
        id: point.id,
        type: "h2h_hotspot",
        label: point.name,
        category: point.zoneName,
        lat: point.lat,
        lng: point.lng,
        score: point.strength,
        poiCount: point.poi,
        source: "POI/TPL cluster"
      })).filter(point => Number.isFinite(point.lat) && Number.isFinite(point.lng));
    }
    if (isBusinessStep2) {
      return businessMetrics.clusterRows.slice(0, 24).map(point => ({
        id: point.id,
        type: "b2b_cluster",
        label: point.name,
        category: point.dominant || point.zoneName,
        lat: point.lat,
        lng: point.lng,
        score: point.score,
        poiCount: point.activities,
        source: "POI business cluster"
      })).filter(point => Number.isFinite(point.lat) && Number.isFinite(point.lng));
    }
    return (civiciState?.points || []).slice(0, 50).map(point => ({
      id: point.id,
      type: "d2d_address_sample",
      label: [point.via, point.numeroCivico].filter(Boolean).join(" ") || "Civico OSM",
      category: point.comune || "Civico",
      lat: point.lat,
      lng: point.lng,
      score: null,
      poiCount: null,
      source: "OSM address sample"
    })).filter(point => Number.isFinite(point.lat) && Number.isFinite(point.lng));
  }, [isMovementStep2, isBusinessStep2, h2hMetrics.clusters, businessMetrics.clusterRows, civiciState?.points]);
  const dedupedSelZonesForCalc = useMemo(() => {
    const seen = new Set();
    const res = [];
    for (const z of selZones) {
      if (!z) continue;
      const k = String(z.name || z.id).trim().toLowerCase();
      if (!seen.has(k)) {
        seen.add(k);
        res.push(z);
      }
    }
    return res;
  }, [selZones]);
  const step2FamiliesCalc = useMemo(() => {
    if (!isResidentialStep2 || dedupedSelZonesForCalc.length === 0) return {
      families: 0,
      pop: 0,
      recFlyers: 0
    };
    const rawFam = dedupedSelZonesForCalc.reduce((a, z) => a + (Number(z.families) || 0), 0);
    const rawPop = dedupedSelZonesForCalc.reduce((a, z) => a + (Number(z.pop || z.population) || 0), 0);
    const rawRec = dedupedSelZonesForCalc.reduce((a, z) => a + (Number(z.flyersMin) || 0), 0);
    const rawArea = dedupedSelZonesForCalc.reduce((a, z) => a + (Number(z.area) || 0), 0);
    debugStep2Log("[STEP2_SELECTED_AREAS_COUNT]", selZones.length);
    debugStep2Log("[STEP2_DEDUPED_AREAS_COUNT]", dedupedSelZonesForCalc.length);
    debugStep2Log("[STEP2_FAMILIES_CALC_INPUT]", {
      rawFam,
      rawPop,
      rawRec,
      rawArea,
      radiusKm
    });
    const maxPlausibleRadiusFam = Math.max(120000, Math.round(Math.PI * Number(radiusKm || 3) * Number(radiusKm || 3) * 5500));
    // Modalità Comuni: comuni scelti manualmente possono legittimamente superare
    // il tetto pensato per un'area a raggio — si mantiene solo il controllo di
    // coerenza col recommended, non il tetto ad area-raggio (che qui non ha
    // senso). Modalità Raggio/CAP: espressione invariata.
    const isOutOfScale = searchMode === "municipality" ? rawRec > 0 && rawFam > rawRec * 1.6 : searchMode !== "cap" && Number(radiusKm) > 0 && rawFam > maxPlausibleRadiusFam || rawRec > 0 && rawFam > rawRec * 1.6;
    const finalFam = isOutOfScale ? Math.round((rawRec || flyerQuantityFromStep1 || 20000) / 1.08) : rawFam;
    const finalPop = isOutOfScale || rawPop > finalFam * 4 ? Math.round(finalFam * 2.3) : rawPop;
    debugStep2Log("[STEP2_FAMILIES_CALC_OUTPUT]", {
      finalFam,
      finalPop,
      wasAdjusted: finalFam !== rawFam
    });
    return {
      families: finalFam,
      pop: finalPop,
      recFlyers: rawRec,
      // Famiglie ricavate dal fabbisogno (dato ISTAT non coerente con l'area):
      // a valle si etichettano come stima, non come ISTAT.
      familiesEstimated: Boolean(isOutOfScale)
    };
  }, [isResidentialStep2, dedupedSelZonesForCalc, radiusKm, searchMode, flyerQuantityFromStep1]);
  const serviceKpis = selZones.length > 0 ? {
    area: selZones.reduce((a, z) => a + (Number(z.area) || 0), 0).toFixed(1),
    hotspotStrength: isMovementStep2 ? h2hMetrics.zones : Math.round(selZones.reduce((a, z) => a + (h2hHotspotStrength(z) || 0), 0) / selZones.length),
    families: isResidentialStep2 ? step2FamiliesCalc.families : 0,
    familiesEstimated: isResidentialStep2 ? Boolean(step2FamiliesCalc.familiesEstimated) : false,
    pop: isResidentialStep2 ? step2FamiliesCalc.pop : 0,
    population: isResidentialStep2 ? step2FamiliesCalc.pop : 0,
    coverage: isResidentialStep2 ? requiredFlyers > 0 ? Math.min(100, Math.round(allocationFlyers / requiredFlyers * 100)) : familiesWeightedCoverage(selZones) : null,
    recommendedFlyers: isResidentialStep2 ? selZones.reduce((a, z) => a + (Number(z.flyersMin) || 0), 0) : 0,
    selectedComuni: selZones.map(z => z.name),
    intersectedNils,
    selectedNil: selectedNils,
    selectedNils,
    analysisLevel: activeAnalysisLevel,
    comuniCount: selZones.length,
    poi: isMovementStep2 ? h2hMetrics.poi : selZones.reduce((a, z) => a + (Number(z.poi) || 0), 0),
    operationalZones: isMovementStep2 ? h2hMetrics.zones : selZones.length,
    hotspotCount: isMovementStep2 ? h2hMetrics.zones : 0,
    tplStops: isMovementStep2 ? h2hMetrics.tplStops : 0,
    stations: isMovementStep2 ? h2hMetrics.stations : 0,
    metro: isMovementStep2 ? h2hMetrics.metro : 0,
    universities: isMovementStep2 ? h2hMetrics.universities : 0,
    localAttractors: isMovementStep2 ? h2hMetrics.localAttractors : 0,
    gpsWaypoints: operationalWaypoints.length,
    transitStops: isMovementStep2 ? h2hMetrics.transitTotal : selZones.reduce((a, z) => a + (Number(z.transitStops) || 0) + (Number(z.trainStations) || 0), 0),
    flowScore: isMovementStep2 ? h2hMetrics.flowScore : selZones.length ? Math.round(selZones.reduce((a, z) => a + (Number(z.flowScore) || 0), 0) / selZones.length) : 0,
    businesses: isBusinessStep2 ? businessMetrics.businesses : selZones.reduce((a, z) => a + (Number(z.bizTotal) || 0), 0),
    competitors: isBusinessStep2 ? businessMetrics.competitors : selZones.reduce((a, z) => a + (Number(z.competitors) || 0), 0),
    commercialDensity: isBusinessStep2 ? businessMetrics.commercialDensity : selZones.length ? Math.round(selZones.reduce((a, z) => a + (Number(z.commDensB2B) || 0), 0) / selZones.length) : 0,
    clusters: isBusinessStep2 ? businessMetrics.clusters : selZones.reduce((a, z) => a + (Number(z.clusters) || 0), 0),
    targetBusinesses: isBusinessStep2 ? businessMetrics.targetBusinesses : selZones.reduce((a, z) => a + (Number(z.targetBiz) || 0), 0),
    cdIdx: isBusinessStep2 ? businessMetrics.cdIdx : selZones.length ? Math.round(selZones.reduce((a, z) => a + (Number(z.cdIdx) || 0), 0) / selZones.length) : 0,
    familyIndex: isResidentialStep2 && selZones.length ? Math.round(selZones.reduce((a, z) => a + (Number(z.familyIdx) || 0), 0) / selZones.length) : null,
    reachScore: isResidentialStep2 && selZones.length ? Math.round(selZones.reduce((a, z) => a + (Number(z.reachD2D) || 0), 0) / selZones.length) : null,
    roiScore: isResidentialStep2 && selZones.length ? Math.round(selZones.reduce((a, z) => a + (Number(z.roiD2D) || 0), 0) / selZones.length) : null,
    confidenceScore: isResidentialStep2 && selZones.length ? Math.round(selZones.reduce((a, z) => a + (Number(z.confD2D) || 0), 0) / selZones.length) : null
  } : {
    area: "0",
    hotspotStrength: isMovementStep2 ? h2hMetrics.zones : 0,
    families: 0,
    pop: 0,
    population: 0,
    coverage: 0,
    recommendedFlyers: 0,
    selectedComuni: [],
    intersectedNils: [],
    selectedNil: [],
    selectedNils: [],
    analysisLevel: activeAnalysisLevel,
    comuniCount: 0,
    poi: isMovementStep2 ? h2hMetrics.poi : 0,
    operationalZones: isMovementStep2 ? h2hMetrics.zones : isBusinessStep2 ? businessMetrics.clusters : 0,
    hotspotCount: isMovementStep2 ? h2hMetrics.zones : 0,
    tplStops: isMovementStep2 ? h2hMetrics.tplStops : 0,
    stations: isMovementStep2 ? h2hMetrics.stations : 0,
    metro: isMovementStep2 ? h2hMetrics.metro : 0,
    universities: isMovementStep2 ? h2hMetrics.universities : 0,
    localAttractors: isMovementStep2 ? h2hMetrics.localAttractors : 0,
    gpsWaypoints: operationalWaypoints.length,
    transitStops: isMovementStep2 ? h2hMetrics.transitTotal : 0,
    flowScore: isMovementStep2 ? h2hMetrics.flowScore : 0,
    businesses: isBusinessStep2 ? businessMetrics.businesses : 0,
    competitors: isBusinessStep2 ? businessMetrics.competitors : 0,
    commercialDensity: isBusinessStep2 ? businessMetrics.commercialDensity : 0,
    clusters: isBusinessStep2 ? businessMetrics.clusters : 0,
    targetBusinesses: isBusinessStep2 ? businessMetrics.targetBusinesses : 0,
    cdIdx: isBusinessStep2 ? businessMetrics.cdIdx : 0,
    familyIndex: null,
    reachScore: null,
    roiScore: null,
    confidenceScore: null
  };
  // ── DIAGNOSTICA TEMPORANEA (ticket "FETCH OK, apiData DOES NOT POPULATE") ──
  // [STEP2_ANALYSIS_RESPONSE]: cosa riceve DAVVERO questo browser da
  // analysis-istat (solo campi safe). [STEP2_ANALYSIS_MAPPING]: dove la
  // pipeline apiData -> apiZones -> zonesInRadius -> selZones -> serviceKpis
  // perde le zone. Log solo al cambio (niente spam).
  const analysisRespSigRef = useRef(null);
  const analysisMapSigRef = useRef(null);
  useEffect(() => {
    if (!isStep2DebugEnabled()) return;
    if (!apiData && !apiError) return;
    const bd = Array.isArray(apiData?.comuni_breakdown) ? apiData.comuni_breakdown : [];
    const nbd = Array.isArray(apiData?.nil_breakdown) ? apiData.nil_breakdown : [];
    const safeRow = r => (r && typeof r === "object"
      ? Object.fromEntries(Object.entries(r)
          .filter(([k]) => !/key|token|auth|secret|apikey/i.test(k))
          .slice(0, 24)
          .map(([k, val]) => [k, val && typeof val === "object" ? (Array.isArray(val) ? `[array:${val.length}]` : "{obj}") : val]))
      : null);
    const payload = {
      apiError: apiError || apiData?.error || null,
      topLevelKeys: apiData && typeof apiData === "object" ? Object.keys(apiData) : null,
      valuesKeys: apiData?.values && typeof apiData.values === "object" ? Object.keys(apiData.values) : null,
      famiglie_stimate: apiData?.values?.famiglie_stimate ?? null,
      volantini_consigliati: apiData?.values?.volantini_consigliati ?? null,
      popolazione_stimata: apiData?.values?.popolazione_stimata ?? null,
      comuniBreakdownLen: bd.length,
      nilBreakdownLen: nbd.length,
      breakdownRow0Keys: bd[0] ? Object.keys(bd[0]) : null,
      breakdownRow0: safeRow(bd[0]),
      breakdownRow1: safeRow(bd[1]),
      metadata: apiData?.metadata && typeof apiData.metadata === "object" ? apiData.metadata : null,
      municipalityEcho: apiData?.metadata?.municipality || apiData?.metadata?.comune || null,
    };
    const sig = JSON.stringify(payload);
    if (analysisRespSigRef.current === sig) return;
    analysisRespSigRef.current = sig;
    // eslint-disable-next-line no-console
    console.warn("[STEP2_ANALYSIS_RESPONSE]", payload);
  }, [apiData, apiError]);
  useEffect(() => {
    if (!isStep2DebugEnabled()) return;
    if (!city || !apiRequestSettled) return;
    const payload = {
      apiDataPresent: Boolean(apiData) && !apiData.error,
      apiHasAggregateValues,
      comuniBreakdownLen: Array.isArray(apiData?.comuni_breakdown) ? apiData.comuni_breakdown.length : null,
      apiToZonesInputCity: city ? { name: city.name ?? null, label: city.label ?? null, comune: city.comune ?? null, municipality_code: city.municipality_code ?? city.municipalityCode ?? null } : null,
      selectedMunicipality: selectedMunicipality || null,
      requestedAnalysisLevel,
      coverageMode,
      apiZonesLen: Array.isArray(apiZones) ? apiZones.length : null,
      apiZoneNames: Array.isArray(apiZones) ? apiZones.slice(0, 10).map(z => z.name) : null,
      hasUsefulApiZones,
      zonesInRadiusLen: Array.isArray(zonesInRadius) ? zonesInRadius.length : null,
      selectedLen: Array.isArray(selected) ? selected.length : null,
      selZonesLen: Array.isArray(selZones) ? selZones.length : null,
      serviceKpisFamilies: serviceKpis?.families ?? null,
      serviceKpisRecommended: serviceKpis?.recommendedFlyers ?? null,
      territorialDataUnavailable,
    };
    const sig = JSON.stringify(payload);
    if (analysisMapSigRef.current === sig) return;
    analysisMapSigRef.current = sig;
    // eslint-disable-next-line no-console
    console.warn("[STEP2_ANALYSIS_MAPPING]", payload);
  }, [city, apiRequestSettled, apiData, apiHasAggregateValues, apiZones, hasUsefulApiZones, zonesInRadius, selected, selZones, serviceKpis, territorialDataUnavailable, selectedMunicipality, requestedAnalysisLevel, coverageMode]);

  // Somma su SOLO i comuni realmente selezionati (selZones, già filtrato
  // sui chip scelti manualmente) — non un singolo comune "principale":
  // con 1 comune coincide col totale di quel comune, con N comuni è la
  // somma dei loro totali reali.
  // Box "Copertura stimata": DEVE leggere la stessa fonte primaria del
  // pannello destro/viewModel (serviceKpis.families → step2FamiliesCalc, somma
  // su tutte le zone selezionate), mai un valore ricalcolato a parte o la
  // prima riga (DUOMO/9.589) — quella era la causa esatta del box sbagliato.
  const municipalityTotalFamilies = (() => {
    if (!isResidentialStep2) return null;
    const areaFam = Number(serviceKpis?.families) || 0;
    return areaFam > 0 ? Math.round(areaFam) : null;
  })();
  const municipalityTotalFamiliesLabel = municipalityTotalFamilies != null ? municipalityTotalFamilies.toLocaleString("it-IT", {
    useGrouping: true
  }) : searchMode === "municipality" && selectedComuni.length > 1 ? "Totale territorio non disponibile" : "Totale Comune non disponibile";
  const municipalityTotalFamiliesRowLabel = !isComuneMode ? "Totale stimato area selezionata" : hasUnconfirmedAddressPoint ? "Totale stimato Indirizzo / NIL" : (nilManualMode || isNilAnalysis || areaMode === "custom_zone") && selZones.length < allZones.length ? "Totale stimato NIL selezionate" : selectedComuni.length > 1 ? "Totale territorio selezionato" : "Totale stimato Comune";
  // Rete di sicurezza (§5): una zona accettata in modalità Comune con dati
  // interamente a zero non deve passare per "comune valido" — copre sia il
  // caso residuo di un risultato non-comune sfuggito al filtro tipo (es.
  // quartiere geocodificato con tipo inatteso: zonesInRadius resta VUOTO
  // perché nessun comune ha quel nome — per questo NON si richiede
  // zonesInRadius.length > 0), sia un vero comune ISTAT senza dati.
  const activeComuneZeroData = isComuneMode && isResidentialStep2 && Boolean(city) && !apiLoading && !milanoComuneNilInsufficient && !hasUnconfirmedAddressPoint && Date.now() - municipalitySwitchAtRef.current >= 800 && (Number(serviceKpis?.families) || 0) === 0 && (Number(requiredFlyers) || 0) === 0;
  // Incidenza sul comune (custom_zone/Milano): peso geografico reale delle
  // zone NIL selezionate sul totale del comune — dato secondario, mai
  // mostrato come "copertura" principale (che resta il budget volantini).
  const selectedAreaFamiliesLabel = serviceKpis?.families > 0 ? serviceKpis.families.toLocaleString("it-IT", {
    useGrouping: true
  }) : "Dato non disponibile";
  // KPI per il tooltip del confine comune attivo sulla mappa — memoizzato su
  // primitivi per non far ri-renderizzare i layer Leaflet a ogni render React.
  const boundaryKpisForMap = useMemo(() => ({
    families: Number(serviceKpis?.families) || 0,
    coveragePercent: Number(serviceKpis?.coverage) || 0,
    insertedFlyers: Number(flyerQuantityFromStep1) || 0,
    recommendedFlyers: Number(requiredFlyers) || 0
  }), [serviceKpis?.families, serviceKpis?.coverage, flyerQuantityFromStep1, requiredFlyers]);
  const recommendedFlyersValue = Number(requiredFlyers) > 0 ? Math.round(Number(requiredFlyers)) : Number(serviceKpis?.recommendedFlyers) > 0 ? Math.round(Number(serviceKpis.recommendedFlyers)) : null;
  const formattedRecommendedFlyers = recommendedFlyersValue != null ? recommendedFlyersValue.toLocaleString("it-IT", {
    useGrouping: true
  }) : "N.D.";
  useEffect(() => {
    setDismissedAdvisoryRadius(null);
  }, [flyerQuantityFromStep1, city?.id, city?.lat, city?.lng, selectedSearchPoint?.label]);
  const recommendedRadiusForSlider = useMemo(() => {
    if (!isRadiusMode || !S2_RADII || S2_RADII.length === 0) return null;
    const currentRadius = Number(radiusKm) || Number(radius) || 3;
    const currReq = Number(requiredFlyers > 0 ? requiredFlyers : serviceKpis?.recommendedFlyers || 0);
    const currQty = Number(flyerQuantityFromStep1 || allocationFlyers || 0);
    if (currReq <= 0 || currQty <= 0 || !Number.isFinite(currentRadius) || currentRadius <= 0) {
      return currentRadius;
    }
    const idealRadius = currentRadius * Math.sqrt(currQty / currReq);
    return S2_RADII.reduce((closest, option) => Math.abs(option - idealRadius) < Math.abs(closest - idealRadius) ? option : closest);
  }, [isRadiusMode, radiusKm, radius, requiredFlyers, serviceKpis?.recommendedFlyers, flyerQuantityFromStep1, allocationFlyers]);
  const radiusAdvisoryData = useMemo(() => {
    if (!isRadiusMode || !city && selectedComuni.length === 0 && !searchedLocation || apiLoading) return null;
    const currentRadius = Number(radiusKm) || Number(radius) || 3;
    if (!Number.isFinite(currentRadius) || currentRadius <= 0) return null;
    const currReq = Number(requiredFlyers > 0 ? requiredFlyers : serviceKpis?.recommendedFlyers || 0);
    const currQty = Number(flyerQuantityFromStep1 || allocationFlyers || 0);
    const covPct = Number(serviceKpis?.coverage ?? (currReq > 0 ? Math.min(100, Math.round(currQty / currReq * 100)) : 100));
    const status = getCoverageStatus(covPct);
    const recRadius = recommendedRadiusForSlider || currentRadius;
    const isDismissed = dismissedAdvisoryRadius === currentRadius;
    return {
      currentRadius,
      recRadius,
      currReq,
      currQty,
      covPct,
      status,
      isDismissed
    };
  }, [isRadiusMode, city, selectedComuni.length, searchedLocation, apiLoading, radiusKm, radius, requiredFlyers, serviceKpis?.recommendedFlyers, serviceKpis?.coverage, flyerQuantityFromStep1, allocationFlyers, recommendedRadiusForSlider, dismissedAdvisoryRadius]);
  const radiusInsightRows = zonesInRadius.map(z => ({
    id: z.id,
    name: z.name,
    selected: selected.includes(z.id),
    pct: z.pct,
    score: isResidentialStep2 ? residentialStrength(z) : isMovementStep2 ? h2hHotspotStrength(z) : isBusinessStep2 ? businessZoneScore(z) : z.pct,
    detail: isResidentialStep2 ? `${z.families.toLocaleString("it-IT", {
      useGrouping: true
    })} famiglie` : isMovementStep2 ? `${z.poi} POI – ${z.transitStops} fermate` : isBusinessStep2 ? `${z.targetBiz} target – ${z.competitors} competitor` : `${zCap(z).toLocaleString("it-IT", {
      useGrouping: true
    })} volantini`
  }));
  const addBestUnselectedZone = () => {
    const next = radiusInsightRows.find(z => !selected.includes(z.id));
    if (next) setSelected(prev => [...new Set([...prev, next.id])]);
  };
  const zoneSortValue = (zone, sortId) => {
    if (sortId === "coverage") return Number(zone.coverage ?? zone.pct ?? zone.percent_nel_raggio ?? 0);
    if (sortId === "families") return Number(zone.families ?? zone.famiglie ?? 0);
    if (sortId === "assigned") {
      const alloc = zonesAllocation.find(a => a.id === zone.id);
      return Math.max(0, Number(alloc?.assignedFlyers || alloc?.assigned || alloc?.allocated || alloc?.volantini_assegnati || 0));
    }
    return Number(zone.families ?? zone.famiglie ?? zCap(zone) ?? 0);
  };
  const zoneCoverageSortGroup = zone => {
    const alloc = zonesAllocation.find(a => a.id === zone.id);
    const assigned = Math.max(0, Number(alloc?.assignedFlyers || alloc?.assigned || alloc?.allocated || alloc?.volantini_assegnati || 0));
    const required = Math.max(0, Number(alloc?.requiredFlyers || alloc?.needed || alloc?.volantini_necessari || zCap(zone) || 0));
    if (assigned <= 0) return 2;
    if (assigned >= required) return 0;
    return 1;
  };
  const effectiveZonesForResidentialList = useMemo(() => {
    if (selZones.length > 0 && selZones.length !== allZones.length && (hasUnconfirmedAddressPoint || isNilAnalysis || nilManualMode || requestedAnalysisLevel === "nil" || selectedComuni && selectedComuni.length > 1 || areaMode === "custom_zone" || areaMode === "unconfirmed_address")) {
      return selZones;
    }
    return allZones;
  }, [allZones, selZones, hasUnconfirmedAddressPoint, isNilAnalysis, nilManualMode, requestedAnalysisLevel, selectedComuni, areaMode]);
  const sortedResidentialZones = useMemo(() => [...effectiveZonesForResidentialList].sort((a, b) => {
    if (zoneListSort === "relevance") {
      const groupDiff = zoneCoverageSortGroup(a) - zoneCoverageSortGroup(b);
      if (groupDiff) return groupDiff;
    }
    const diff = zoneSortValue(b, zoneListSort) - zoneSortValue(a, zoneListSort);
    return diff || String(a.name || "").localeCompare(String(b.name || ""), "it");
  }), [effectiveZonesForResidentialList, zoneListSort, zonesAllocation]);
  const shouldGroupMarginalZones = isResidentialStep2 && searchMode !== "cap" && sortedResidentialZones.length > GRANDE_CITTA_ZONE_THRESHOLD;
  const relevantResidentialZones = useMemo(() => {
    if (!shouldGroupMarginalZones) return sortedResidentialZones;
    const relevant = sortedResidentialZones.filter(z => isZonaRilevante(z));
    return relevant.length || !sortedResidentialZones.length ? relevant : [sortedResidentialZones[0]];
  }, [shouldGroupMarginalZones, sortedResidentialZones]);
  const relevantResidentialZoneIds = useMemo(() => new Set(relevantResidentialZones.map(z => z.id)), [relevantResidentialZones]);
  const marginalResidentialZones = useMemo(() => shouldGroupMarginalZones ? sortedResidentialZones.filter(z => !relevantResidentialZoneIds.has(z.id)) : [], [shouldGroupMarginalZones, sortedResidentialZones, relevantResidentialZoneIds]);
  const marginalZoneFamilies = marginalResidentialZones.reduce((sum, z) => sum + Number(z.families ?? z.famiglie ?? 0), 0);
  // Share of the radius families held by the grouped marginal zones (not a sum of per-zone %).
  const marginalZoneCoverage = familiesShare(marginalResidentialZones, sortedResidentialZones);
  const zoneRowsForList = useMemo(() => {
    if (isMovementStep2) return h2hMetrics.clusters.map(z => ({
      type: "zone",
      zone: z
    }));
    if (isBusinessStep2 && businessMetrics.clusterRows.length) return businessMetrics.clusterRows.map(z => ({
      type: "zone",
      zone: z
    }));
    const rows = relevantResidentialZones.map(z => ({
      type: "zone",
      zone: z
    }));
    if (marginalResidentialZones.length) {
      rows.push({
        type: "marginal-summary"
      });
      if (showMarginalZones) rows.push(...marginalResidentialZones.map(z => ({
        type: "zone",
        zone: z,
        marginal: true
      })));
    }
    return rows;
  }, [isMovementStep2, isBusinessStep2, h2hMetrics.clusters, businessMetrics.clusterRows, relevantResidentialZones, marginalResidentialZones, showMarginalZones]);
  const zoneListSourceCount = isMovementStep2 ? h2hMetrics.clusters.length : isBusinessStep2 && businessMetrics.clusterRows.length ? businessMetrics.clusterRows.length : sortedResidentialZones.length;
  const primaryCoveredZones = zonesAllocation.filter(z => Number(z.assignedFlyers || 0) > 0).sort((a, b) => Number(b.assignedFlyers || 0) - Number(a.assignedFlyers || 0)).slice(0, 3).map(z => z.name).filter(Boolean);
  const summaryComuniStats = useMemo(() => {
    // Fonte: TUTTE le zone realmente coinvolte (stessa sorgente di
    // zoneListSourceCount), MAI zoneRowsForList — quella esclude le zone
    // "marginali" quando la lista card è collassata/raggruppata (soglia
    // isZonaRilevante), il che faceva mostrare "27 NIL coinvolte" invece
    // delle 37 reali intersecate dal raggio 3km (bug segnalato nel ticket).
    const zoneRows = (isMovementStep2 ? h2hMetrics.clusters : isBusinessStep2 && businessMetrics.clusterRows.length ? businessMetrics.clusterRows : sortedResidentialZones).map(z => ({
      zone: z
    }));
    let coperti = 0;
    let parziali = 0;
    let esclusi = 0;
    zoneRows.forEach(row => {
      const z = row.zone;
      const alloc = zonesAllocation.find(a => a.id === z.id) || {
        requiredFlyers: zCap(z),
        assignedFlyers: 0
      };
      const assigned = Math.max(0, Math.round(Number(alloc.assignedFlyers || alloc.assigned || alloc.allocated || alloc.volantini_assegnati || 0)));
      const required = Math.max(0, Math.round(Number(alloc.requiredFlyers || alloc.needed || alloc.volantini_necessari || zCap(z) || 0)));
      const pct = required > 0 ? assigned / required * 100 : assigned > 0 ? 100 : 0;
      const status = getCoverageStatus(pct);
      if (status === "coperto") coperti++;else if (status === "parziale") parziali++;else esclusi++;
    });
    return {
      total: zoneRows.length,
      coperti,
      parziali,
      esclusi
    };
  }, [isMovementStep2, isBusinessStep2, h2hMetrics.clusters, businessMetrics.clusterRows, sortedResidentialZones, zonesAllocation]);

  // ── UX Milano (ticket "MILANO UX UPGRADE") — SOLO presentazionale ──────────
  // Nessun calcolo territoriale nuovo: legge valori canonici gia' derivati
  // sopra (hasMilanoTerritory, summaryComuniStats, zonesAllocation, serviceKpis,
  // conteggi NIL per modalita'). `nilQuery` filtra SOLO le righe mostrate.
  const milanoUxVisible = isResidentialStep2 && hasMilanoTerritory;
  const milanoClientView = milanoUxVisible && !isAdminView && !isCapMode;
  const milanoClientMode = nilManualMode ? "nil" : isRadiusMode ? "radius" : addressFullCoverageConfirmed ? "municipality" : null;
  const milanoClientHasSelection = Boolean(milanoClientMode && (milanoClientMode !== "nil" || selected.length > 0));
  // ── UX fuori Milano (ticket "STEP 2 UX FUORI MILANO") — SOLO presentazionale ──
  // Due card d'ingresso (Comuni / Raggio) prima della configurazione avanzata.
  // Nessuno state nuovo e nessun calcolo: la modalità è DERIVATA da stati
  // canonici già esistenti e le card chiamano solo switchToComuneMode /
  // switchToRadiusMode. "Comuni" = comune completo esistente (+ multi-comune).
  // Già scelto se: tab Raggio attivo, conferma comune completo, più comuni
  // selezionati, oppure una decisione quantità già presa (rientro da Step 3).
  // Il riepilogo (Step2SummaryPanel) e "Continua" NON sono toccati: stessi
  // gate di prima. Le card nascondono solo la configurazione avanzata.
  const outsideMilanoGuidedView = isOutsideMilanoGuidedView({ isResidentialStep2, hasMilanoTerritory, isAdminView, isCapMode, hasCity: Boolean(city) });
  const outsideMilanoMode = deriveOutsideMilanoMode({ isRadiusMode, addressFullCoverageConfirmed, selectedComuniCount: selectedComuni?.length || 0, coverageDecision });
  const outsideMilanoAwaitingChoice = outsideMilanoGuidedView && outsideMilanoMode === null;
  const milanoNilStats = useMemo(() => ({
    available: Number(summaryComuniStats?.total) || availableNils.length || 0,
    full: Number(summaryComuniStats?.coperti) || 0,
    partial: Number(summaryComuniStats?.parziali) || 0,
    excluded: Number(summaryComuniStats?.esclusi) || 0,
  }), [summaryComuniStats, availableNils.length]);
  const milanoFilteredZoneRows = useMemo(
    () => zoneRowsForList,
    [zoneRowsForList]
  );
  // SORGENTE CANONICA della ricerca NIL: tutte le NIL di Milano dal dataset API
  // (apiZones), MAI zonesInRadius/selZones/zoneRowsForList, che cambiano con
  // modalita', indirizzo non confermato, raggio e selezione ("0 zone trovate su 1").
  const allMilanoNilRows = useMemo(() => {
    if (!milanoUxVisible || !Array.isArray(apiZones)) return [];
    const seen = new Set();
    const rows = [];
    for (const z of apiZones) {
      if (!z || !(z.isNil || z.territoryLevel === "nil" || z.nilCode || z.nil_code)) continue;
      if (seen.has(z.id)) continue;
      seen.add(z.id);
      rows.push({ type: "zone", zone: z });
    }
    return rows;
  }, [milanoUxVisible, apiZones]);
  const milanoGlobalNilRows = allMilanoNilRows;
  // Incidenza sul comune: families of the selected NIL / families of all Milano NIL loaded (never a sum of %).
  const zoneCoveragePctForBox = isNilAnalysis && selZones.length > 0 ? familiesShareOfTotal(selZones, allMilanoNilRows.map(row => row.zone)) : null;
  const nilSearchPoolStatus = allMilanoNilRows.length > 0 ? "ready" : (apiError && !apiLoading ? "error" : "loading");
  const [focusedNil, setFocusedNil] = useState(null);
  const focusNilSearchResult = useCallback((result) => {
    const zone = result && (apiZones || []).find(z => z.id === result.id);
    if (!zone) return;
    setFocusedNil({ id: zone.id, geometry: zone.geometry || zone.geometry_geojson || pickRealComuneGeometry(zone) || null, nonce: Date.now() });
  }, [apiZones]);
  // TICKET — "Trova una zona" -> autocomplete reale. Stessa sorgente dati di
  // milanoFilteredZoneRows (zoneRowsForList gia' calcolate sopra), solo
  // ri-ordinate (prefisso prima) e mappate a {id,name,isNil} per la tendina
  // risultati di MilanoGuidance. Nessun nuovo calcolo territoriale, nessuna
  // chiamata di rete: puro riuso presentazionale.
  // BUG (ticket): la ricerca leggeva zoneRowsForList, cioe' SOLO le zone gia'
  // selezionate/visibili ("comasina" con BRUZZANO selezionata -> 0 su 1). Ora
  // legge il dataset NIL canonico completo (allMilanoNilRows da apiZones = tutte le NIL
  // caricate, indipendente dalla selezione) e marca quali sono selezionate.
  const selectedZoneIdSet = useMemo(() => new Set(nilManualMode ? selected : selZones.map(z => z.id)), [nilManualMode, selected, selZones]);
  const milanoNilSearchResults = useMemo(
    () => (milanoUxVisible && !isCapMode && nilQuery
      ? rankNilSearchResults(milanoGlobalNilRows, nilQuery, { limit: 20 }).map(r => ({ ...r, isSelected: selectedZoneIdSet.has(r.id) }))
      : []),
    [milanoUxVisible, isCapMode, nilQuery, milanoGlobalNilRows, selectedZoneIdSet]
  );
  const milanoLowCoverage = Boolean(
    milanoUxVisible && isMilanoComuneCollapsible &&
    Number.isFinite(Number(serviceKpis?.coverage)) && Number(serviceKpis?.coverage) < 60
  );
  const aiAgg = selZones.length > 0 ? {
    pop: selZones.reduce((a, z) => a + (z.pop || 0), 0),
    families: selZones.reduce((a, z) => a + (z.families || 0), 0),
    bizTotal: selZones.reduce((a, z) => a + (z.bizTotal || 0), 0),
    commDensB2B: Math.round(selZones.reduce((a, z) => a + (z.commDensB2B || 0), 0) / selZones.length),
    areaType: selZones.length === 1 ? selZones[0].areaType || "-" : "Mista (" + selZones.length + " zone)",
    poi: selZones.reduce((a, z) => a + (z.poi || 0), 0),
    reddito: Math.round(selZones.reduce((a, z) => a + (z.reddito || 0), 0) / selZones.length),
    densita: Math.round(selZones.reduce((a, z) => a + (z.densita || 0), 0) / selZones.length),
    occup: Math.round(selZones.reduce((a, z) => a + (z.occup || 0), 0) / selZones.length),
    stranieri: Math.round(selZones.reduce((a, z) => a + (z.stranieri || 0), 0) / selZones.length * 10) / 10,
    imprese: selZones.reduce((a, z) => a + (z.imprese || 0), 0),
    indVec: Math.round(selZones.reduce((a, z) => a + (z.indVec || 0), 0) / selZones.length),
    eta14: (() => {
      const v = selZones.map(z => z.eta14).filter(n => n != null);
      return v.length ? Math.round(v.reduce((a, n) => a + n, 0) / v.length * 10) / 10 : null;
    })(),
    eta34: (() => {
      const v = selZones.map(z => z.eta34).filter(n => n != null);
      return v.length ? Math.round(v.reduce((a, n) => a + n, 0) / v.length * 10) / 10 : null;
    })(),
    eta64: (() => {
      const v = selZones.map(z => z.eta64).filter(n => n != null);
      return v.length ? Math.round(v.reduce((a, n) => a + n, 0) / v.length * 10) / 10 : null;
    })(),
    eta65: (() => {
      const v = selZones.map(z => z.eta65).filter(n => n != null);
      return v.length ? Math.round(v.reduce((a, n) => a + n, 0) / v.length * 10) / 10 : null;
    })(),
    genderM: (() => {
      const v = selZones.map(z => z.genderM).filter(n => n != null);
      return v.length ? Math.round(v.reduce((a, n) => a + n, 0) / v.length) : null;
    })(),
    genderF: (() => {
      const v = selZones.map(z => z.genderF).filter(n => n != null);
      return v.length ? Math.round(v.reduce((a, n) => a + n, 0) / v.length) : null;
    })(),
    hotspots: selZones.map(z => z.hotspots).filter(Boolean).join(" – ") || null,
    timeSlots: selZones[0]?.timeSlots || "-",
    strongPts: selZones.reduce((a, z) => a + (z.strongPts || 0), 0),
    flowScore: Math.round(selZones.reduce((a, z) => a + (z.flowScore || 0), 0) / selZones.length),
    commDens: Math.round(selZones.reduce((a, z) => a + (z.commDens || 0), 0) / selZones.length),
    familyIdx: Math.round(selZones.reduce((a, z) => a + (z.familyIdx || 0), 0) / selZones.length),
    reachD2D: Math.round(selZones.reduce((a, z) => a + (z.reachD2D || 0), 0) / selZones.length),
    roiD2D: Math.round(selZones.reduce((a, z) => a + (z.roiD2D || 0), 0) / selZones.length),
    confD2D: Math.round(selZones.reduce((a, z) => a + (z.confD2D || 0), 0) / selZones.length),
    transitStops: selZones.reduce((a, z) => a + (z.transitStops || 0), 0),
    trainStations: selZones.reduce((a, z) => a + (z.trainStations || 0), 0),
    nearbyBiz: selZones.reduce((a, z) => a + (z.nearbyBiz || 0), 0),
    reachH2H: Math.round(selZones.reduce((a, z) => a + (z.reachH2H || 0), 0) / selZones.length),
    roiH2H: Math.round(selZones.reduce((a, z) => a + (z.roiH2H || 0), 0) / selZones.length),
    confH2H: Math.round(selZones.reduce((a, z) => a + (z.confH2H || 0), 0) / selZones.length),
    topCats: selZones[0]?.topCats || "-",
    clusters: selZones.reduce((a, z) => a + (z.clusters || 0), 0),
    targetBiz: selZones.reduce((a, z) => a + (z.targetBiz || 0), 0),
    strongZone: selZones.map(z => z.strongZone).filter(Boolean).join(" – ") || null,
    cdIdx: Math.round(selZones.reduce((a, z) => a + (z.cdIdx || 0), 0) / selZones.length),
    reachB2B: Math.round(selZones.reduce((a, z) => a + (z.reachB2B || 0), 0) / selZones.length),
    roiB2B: Math.round(selZones.reduce((a, z) => a + (z.roiB2B || 0), 0) / selZones.length),
    confB2B: Math.round(selZones.reduce((a, z) => a + (z.confB2B || 0), 0) / selZones.length)
  } : null;
  // Pill button style helper
  const pill = (active, c) => ({
    padding: "6px 14px",
    borderRadius: 100,
    cursor: "pointer",
    fontFamily: F.sans,
    fontSize: 12,
    fontWeight: active ? 700 : 400,
    border: `1px solid ${active ? c : "rgba(255,255,255,.1)"}`,
    background: active ? `${c}18` : "rgba(255,255,255,.04)",
    color: active ? c : "rgba(255,255,255,.48)",
    transition: "all.15s",
    whiteSpace: "nowrap"
  });
  // Riga controllo mappa nel pannello "Vista avanzata" (solo visualizzazione, no KPI).
  const MAP_H_PX = 420;
  const _totalFamiliesInRadius = zonesInRadius.reduce((a, z) => a + (z.families || 0), 0);
  // Il contesto iniziale legge gli stessi NIL canonici della ricerca, senza
  // riempire zonesInRadius: i calcoli restano bloccati fino alla scelta utente.
  const zonesWithCoords = (milanoClientView && hasUnconfirmedAddressPoint ? allMilanoNilRows.map(row => row.zone) : zonesInRadius).map((z, i) => {
    const coords = getZoneCoords(z, city, i, zonesInRadius.length);
    if (!coords) return null;
    const weightPct = _totalFamiliesInRadius > 0 ? Math.round((z.families || 0) / _totalFamiliesInRadius * 100) : 0;
    const metricRaw = activeLay ? z[activeLay.field] : null;
    const hasMetric = metricRaw != null && !Number.isNaN(Number(metricRaw));
    if (activeLay && !hasMetric) {
      debugStep2Log('[LAYER_DATA_MISSING]', {
        zone: z.name,
        field: activeLay.field,
        value: metricRaw
      });
    }
    return {
      id: z.id,
      name: z.name,
      lat: coords.lat,
      lng: coords.lng,
      territoryLevel: z.territoryLevel,
      isNil: z.isNil,
      families: z.families || 0,
      coverage: z.coverage || 0,
      area: z.area || 1,
      color: getComuneColor(z.id),
      geometry: pickRealComuneGeometry(z),
      weightPct,
      pop: z.pop || 0,
      volantiniNelRaggio: z.volantiniNelRaggio || z.volantini_nel_raggio || z.flyersMin || 0,
      flyersMin: z.flyersMin || 0,
      flyersMax: z.flyersMax || 0,
      metricColor: hasMetric ? zoneColor(z) : null,
      metricLabel: activeLay ? activeLay.label : null,
      metricFmt: hasMetric ? activeLay.fmt(Number(metricRaw)) : null
    };
  }).filter(Boolean);
  if (activeLay && zonesWithCoords.length > 0) {
    debugStep2Log('[LAYER_DATA_LOADED]', {
      layer: activeLay.id,
      label: activeLay.label,
      zones: zonesWithCoords.length,
      hasData: zonesWithCoords.filter(z => z.metricColor).length
    });
  }

  // addressPreviewNilZones calcolato prima di selZones per consentire al calcolo coperture di risolvere direttamente la zona.

  // Territori realmente usati nel calcolo Raggio (comuni o NIL, secondo
  // zonesInRadius/zonesWithCoords) — SOLO dati già calcolati, nessuna nuova
  // formula. Passati a Step2Map come prop dedicata (coveragePolygons) per non
  // confondere il confine comunale (municipalityBoundary, singola area di
  // contesto) con i poligoni multipli realmente coinvolti nel raggio.
  const mapCoverageZones = useMemo(() => {
    if (hasUnconfirmedAddressPoint && addressPreviewNilZones && Array.isArray(addressPreviewNilZones.all) && addressPreviewNilZones.all.length > 0) {
      return addressPreviewNilZones.all.map(z => ({
        id: z.id,
        name: z.name,
        type: 'nil',
        status: z === addressPreviewNilZones.main || addressPreviewNilZones.containingCandidates?.some(c => c === z) ? 'preview_main' : 'preview_nearby',
        geometry: pickRealComuneGeometry(z) || null,
        lat: z.lat,
        lng: z.lng,
        families: z.families || 0,
        assignedFlyers: 0,
        recommendedFlyers: 0,
        coveragePct: 0
      }));
    }
    if (!isRadiusMode) return [];
    return zonesWithCoords.map(z => {
      const alloc = zoneAllocationById?.[z.id] || null;
      return {
        id: z.id,
        name: z.name,
        type: z.isNil || z.territoryLevel === 'nil' ? 'nil' : 'municipality',
        status: zoneCoverageById?.[z.id] || 'non_coperto',
        geometry: z.geometry || null,
        lat: z.lat,
        lng: z.lng,
        families: z.families || 0,
        assignedFlyers: alloc?.assignedFlyers || 0,
        recommendedFlyers: alloc?.requiredFlyers || z.volantiniNelRaggio || 0,
        coveragePct: alloc?.coveragePercent || 0,
        // BUG (ticket): in Quartieri con indirizzo (searchMode "address", quindi
        // isRadiusMode) i poligoni NIL venivano disegnati SENZA click handler.
        // Cliccabili SOLO in NIL manuale (in Raggio puro la selezione resta
        // automatica); isSelected serve a evidenziare le NIL scelte.
        selectable: Boolean(nilManualMode && (z.isNil || z.territoryLevel === 'nil')),
        isSelected: selectedZoneIdSet.has(z.id)
      };
    });
  }, [isRadiusMode, zonesWithCoords, zoneAllocationById, zoneCoverageById, nilManualMode, selectedZoneIdSet]);
  if (isStep2DebugEnabled() && isRadiusMode) {
    console.log('[STEP2_RADIUS_POLYGONS_DEBUG]', {
      activeAreaTab,
      areaMode,
      radiusKm,
      radiusCenterSource,
      zonesInRadiusLength: zonesInRadius?.length ?? 0,
      mapCoverageZonesLength: mapCoverageZones?.length ?? 0,
      polygonsWithGeometry: mapCoverageZones.filter(z => z.geometry).length,
      polygonsMissingGeometry: mapCoverageZones.filter(z => !z.geometry).map(z => z.name),
      renderedLayerMode: mapCoverageZones.length > 0 ? 'radius_coverage_polygons' : 'radius_circle_only'
    });
  }
  const targetTotal = serviceKpis ? isResidentialStep2 ? serviceKpis.families : isMovementStep2 ? serviceKpis.poi : serviceKpis.businesses : 0;
  const mainTargetLabel = isResidentialStep2 ? "Famiglie stim." : isMovementStep2 ? "POI rilevanti" : "Attività tot.";
  const hasAtLeastOne = totalAssigned > 0 || selZones.length > 0;
  const flyerSurplus = remainingFlyers;
  const missingFlyers = isResidentialStep2 && doorCoverage ? doorCoverage.missingFlyers : Math.max(0, requiredFlyers - flyerQuantityFromStep1);
  if (import.meta.env.DEV && isResidentialStep2 && doorCoverage) {
    // Guardia diagnostica: confronta contro la stessa quantita' "vissuta"
    // usata dal modello canonico (allocationFlyers, post Mantieni/Aumenta a
    // X/Manuale), non contro flyerQuantityFromStep1 (istantanea pre-decisione
    // dello Step1, che resta intenzionalmente congelata). Confrontare contro
    // flyerQuantityFromStep1 produceva un falso positivo persistente ogni
    // volta che l'utente sceglieva una quantita' diversa da quella di Step1.
    const _legacyMissing = Math.max(0, requiredFlyers - allocationFlyers);
    if (_legacyMissing !== doorCoverage.missingFlyers) {
      console.warn("[Phase5] missingFlyers divergence", {
        canonical: doorCoverage.missingFlyers,
        legacy: _legacyMissing
      });
    }
  }
  const firstZ = selZones[0] || null;
  const cfg = serviceMeta;
  const d2dKpiZone = selZones.length > 0 ? {
    ...selZones[0],
    families: selZones.reduce((a, z) => a + (z.families || 0), 0),
    pop: selZones.reduce((a, z) => a + (z.pop || 0), 0),
    area: parseFloat(serviceKpis.area || 0),
    coverage: serviceKpis.coverage,
    flyersMin: serviceKpis.recommendedFlyers,
    flyersMax: selZones.reduce((a, z) => a + (z.flyersMax || 0), 0),
    operDays: selZones.reduce((a, z) => a + (z.operDays || 0), 0)
  } : null;
  const safeMainKpis = (meta, zone) => {
    try {
      return zone && meta?.mainKpis ? meta.mainKpis(zone) : [];
    } catch {
      return [];
    }
  };
  const h2hPassageDensity = selZones.length ? Math.round(selZones.reduce((sum, zone) => sum + (Number(zone.commDens) || 0), 0) / selZones.length) : 0;
  // Use the same live POI/GTFS aggregate in the map, summary and report.
  // Territorial fallback rows may contain older synthetic H2H values.
  const h2hKpiZone = isMovementStep2 ? {
    ...(selZones[0] || firstZ || {}),
    poi: Number(serviceKpis?.poi || 0),
    nearbyBiz: Number(serviceKpis?.localAttractors || 0),
    commDens: h2hPassageDensity,
    flowScore: Number(serviceKpis?.flowScore || 0),
    transitStops: Number(serviceKpis?.tplStops || 0),
    trainStations: Number(serviceKpis?.stations || 0),
    strongPts: Number(serviceKpis?.hotspotCount || 0),
    operDaysH2H: selZones.reduce((a, z) => a + (z.operDaysH2H || 2), 0) || firstZ?.operDaysH2H || 2
  } : firstZ;
  const b2bKpiZone = selZones.length > 0 ? {
    ...selZones[0],
    ...(aiAgg || {}),
    bizTotal: selZones.reduce((a, z) => a + (z.bizTotal || 0), 0) || aiAgg?.bizTotal || firstZ?.bizTotal || 0,
    competitors: serviceKpis?.competitors ?? null,
    commDensB2B: aiAgg?.commDensB2B || firstZ?.commDensB2B || 0,
    reddito: aiAgg?.reddito || firstZ?.reddito || 0,
    cdIdx: aiAgg?.cdIdx || firstZ?.cdIdx || 0,
    operDaysB2B: selZones.reduce((a, z) => a + (z.operDaysB2B || 2), 0) || firstZ?.operDaysB2B || 2
  } : firstZ;
  const residentialMainOutputs = d2dKpiZone ? safeMainKpis(SERVICE_META.d2d, d2dKpiZone).map(k => {
    if (k.l === "Comuni nel raggio") return {
      ...k,
      l: isComuneMode ? territoryPluralLabel : k.l,
      v: String(zonesInRadius.length)
    };
    if (k.l === "Superficie coperta") return {
      ...k,
      v: formatAreaIT(d2dKpiZone.area),
      u: ""
    };
    if (k.l === "Range operativo") return {
      ...k,
      v: `${formatIntegerIT(d2dKpiZone.flyersMin)} – ${formatIntegerIT(d2dKpiZone.flyersMax)}`,
      u: "pz."
    };
    return k;
  }).filter(k => k.l !== "Giorni operativi") : [];
  const h2hMainOutputs = isMovementStep2 && (h2hKpiZone || firstZ) ? safeMainKpis(SERVICE_META.h2h, h2hKpiZone || firstZ).filter(k => k.l !== "Giorni operativi") : [];
  const businessMainOutputs = isBusinessStep2 && (b2bKpiZone || firstZ) ? safeMainKpis(SERVICE_META.b2b, b2bKpiZone || firstZ).filter(k => k.l !== "Giorni operativi") : [];
  const serviceOutputRows = firstZ ? safeMainKpis(serviceMeta, firstZ) : [];
  const residentialMainOutputsNormalized = residentialMainOutputs.map(k => k.l === "Comuni nel raggio" || k.l === territoryPluralLabel ? {
    ...k,
    l: isComuneMode ? territoryPluralLabel : `${territoryPluralLabel} nel raggio`,
    v: String(hasUnconfirmedAddressPoint ? (selZones.length || 1) : (zonesInRadius.length || selZones.length || 0))
  } : k);
  const residentialScores = aiAgg ? SERVICE_META.d2d.advKpis(aiAgg) : [];
  const h2hScores = aiAgg ? SERVICE_META.h2h.advKpis(aiAgg) : [];
  const businessScores = aiAgg ? SERVICE_META.b2b.advKpis(aiAgg) : [];
  const baseScoreRows = isResidentialStep2 ? residentialScores : isMovementStep2 ? [{
    l: "Hotspot Score",
    v: aiAgg?.reachH2H,
    c: "#22C55E"
  }, {
    l: kpiLabel("reachScore"),
    v: aiAgg?.reachH2H,
    c: C.blue
  }, {
    l: kpiLabel("roiScore"),
    v: aiAgg?.roiH2H,
    c: C.green
  }, {
    l: kpiLabel("confidence"),
    v: aiAgg?.confH2H,
    c: C.purple
  }] : isBusinessStep2 ? [{
    l: "Cluster Score",
    v: aiAgg?.cdIdx,
    c: "#22C55E"
  }, {
    l: kpiLabel("reachScore"),
    v: aiAgg?.reachB2B,
    c: C.blue
  }, {
    l: kpiLabel("roiScore"),
    v: aiAgg?.roiB2B,
    c: C.green
  }, {
    l: kpiLabel("confidence"),
    v: aiAgg?.confB2B,
    c: C.purple
  }] : [];
  const advancedScoreRows = [...baseScoreRows, ...(isResidentialStep2 ? [{
    l: "Densità media",
    v: serviceKpis.area && serviceKpis.population ? Math.round(serviceKpis.population / Number(serviceKpis.area)) : null,
    c: C.blue
  }, {
    l: "Indice vecchiaia",
    v: aiAgg?.indVec,
    c: C.yellow
  }, {
    l: "Occupazione",
    v: aiAgg?.occup,
    c: C.green
  }, {
    l: "Stranieri",
    v: aiAgg?.stranieri,
    c: C.teal
  }] : []), ...(isMovementStep2 ? [{
    l: "Foot Traffic",
    v: serviceKpis.flowScore,
    c: C.blue
  }, {
    l: "Hotspot Strength",
    v: serviceKpis.hotspotStrength,
    c: C.green
  }, {
    l: "Transit Index",
    v: serviceKpis.transitStops,
    c: C.purple
  }, {
    l: "Attrattori locali",
    v: serviceKpis.nearbyBiz,
    c: "#22C55E"
  }] : []), ...(isBusinessStep2 ? [{
    l: "Competition Index",
    v: serviceKpis.competitors,
    c: C.red
  }, {
    l: "Commercial Density",
    v: serviceKpis.cdIdx,
    c: C.purple
  }, {
    l: "Cluster Strength",
    v: serviceKpis.clusters,
    c: C.blue
  }, {
    l: "Target Businesses",
    v: serviceKpis.targetBusinesses,
    c: C.green
  }] : [])];
  const residentialRadiusRows = residentialRows(zonesInRadius);
  const radiusMunicipalityRows = useMemo(() => {
    const municipalities = new Map();
    for (const zone of zonesInRadius) {
      const isMilanoNil = zone.isNil || zone.territoryLevel === "nil";
      const id = isMilanoNil ? "milano-nil-total" : zone.id;
      const row = municipalities.get(id) || { id, name: isMilanoNil ? "Milano" : zone.name, families: 0 };
      row.families += Number(zone.families) || 0;
      municipalities.set(id, row);
    }
    return residentialRows([...municipalities.values()]);
  }, [zonesInRadius]);
  const businessCategorySummary = isBusinessStep2 && targetBusinessMeta ? businessMetrics.categories.length ? businessMetrics.categories : bizCategoryChart(selZones, targetBusinessMeta) : [];
  const businessClusterSummary = isBusinessStep2 && targetBusinessMeta ? businessMetrics.clusterRows.length ? businessMetrics.clusterRows : businessRows(selZones, targetBusinessMeta) : [];
  const h2hAttractionSummary = isMovementStep2 ? [{
    label: "POI rilevanti",
    value: h2hMetrics.poi,
    color: "#3B82F6"
  }, {
    label: "Fermate TPL",
    value: h2hMetrics.tplStops,
    color: "#10B981"
  }, {
    label: "Metro",
    value: h2hMetrics.metro,
    color: "#8B5CF6"
  }, {
    label: "Attrattori locali",
    value: h2hMetrics.localAttractors,
    color: "#F59E0B"
  }] : [];
  const h2hHotspotSummary = isMovementStep2 ? h2hMetrics.clusters.slice(0, 6) : [];
  const businessRadiusRows = isBusinessStep2 && targetBusinessMeta ? businessRows(zonesInRadius, targetBusinessMeta).map(row => ({
    ...row,
    competitors: serviceKpis?.competitors ?? null
  })) : [];
  const h2hHotspotRadiusRows = isMovementStep2 ? h2hHotspotRows(zonesInRadius) : [];
  const campaignZones = data.campaignZones || [];
  const totalCampaignFlyers = campaignZones.reduce((sum, z) => sum + Number(z.assigned_flyers || 0), 0);
  const totalCampaignBudget = campaignZones.reduce((sum, z) => sum + Number(z.assigned_budget || 0), 0);
  const uniqueCampaignComuni = new Set(campaignZones.reduce((acc, z) => {
    if (z.selected) acc.push(...z.selected);
    return acc;
  }, [])).size;
  const activeCampaignZone = useMemo(() => campaignZones.find(z => z.id === data.activeZoneId) || campaignZones[0] || null, [campaignZones, data.activeZoneId]);
  const zoneDensity = serviceKpis.area && serviceKpis.population ? Math.round(serviceKpis.population / Number(serviceKpis.area)) : 0;
  const operationalCoveragePercent = requiredFlyers > 0 ? Math.min(100, Math.round(finalFlyersRounded / requiredFlyers * 100)) : 0;
  const serviceScoreInput = isMovementStep2 ? {
    flowScore: serviceKpis.flowScore,
    commDens: h2hPassageDensity,
    transitStops: serviceKpis.transitStops,
    strongPts: serviceKpis.hotspotCount,
    poi: serviceKpis.poi
  } : isBusinessStep2 ? {
    commDensB2B: serviceKpis.commercialDensity,
    reachB2B: serviceKpis.cdIdx,
    roiB2B: serviceKpis.cdIdx,
    targetBiz: serviceKpis.targetBusinesses,
    bizTotal: serviceKpis.businesses,
    clusters: serviceKpis.clusters
  } : null;
  const serviceScore = isMovementStep2 ? h2hHotspotStrength(serviceScoreInput) : isBusinessStep2 ? businessZoneScore(serviceScoreInput) : null;
  const serviceScoreComponents = isMovementStep2 ? ["Flusso potenziale", "Densità di passaggio", "Trasporto pubblico", "Hotspot operativi", "POI rilevanti"] : ["Densità commerciale", "Reach business", "ROI business", "Attività target", "Cluster commerciali"];
  const zoneVerdict = isResidentialStep2 ? getZoneVerdict({
    families: serviceKpis.families,
    density: zoneDensity,
    coverage: serviceKpis.coverage || 0,
    comuniCount: zonesInRadius.length
  }) : {
    score: serviceScore,
    classification: serviceScore >= 78 ? "high" : serviceScore >= 58 ? "medium" : "low",
    components: serviceScoreComponents.map(name => ({
      name
    }))
  };
  const operationalEstimate = estimateOperationalDays(finalFlyersRounded, D2D_DAILY_CAPACITY);
  const operationalAdvice = buildOperationalAdvice({
    score: zoneVerdict.score,
    coverage: isResidentialStep2 ? doorCoverage?.coveragePercent ?? serviceKpis.coverage ?? 0 : operationalCoveragePercent,
    assignedQuantity: finalFlyersRounded,
    recommendedQuantity: requiredFlyers,
    density: zoneDensity || null,
    territoryCount: zonesInRadius.length,
    hasPartialTerritorialData: selZones.some(zone => zone?.isFallback)
  });
  const zoneHumanTitle = city?.label || city?.name || activeCampaignZone?.cityName || search || "Zona selezionata";
  const resolveCampaignZoneCity = useCallback(zone => zone?.city || resolveStep2City(zone?.cityName || zone?.zone_label) || null, []);
  // FASE 2 — etichetta PV (nome opzionale + posizione reale), stessa fonte
  // del riepilogo Step4 e del payload (campaignZonesModel).
  const getCampaignZoneLabel = useCallback((zone, index) => {
    const isZUnconfirmed = zone?.searchMode === "municipality" && !zone?.addressFullCoverageConfirmed && !zone?.nilManualMode && !zone?.addressSearchError && zone?.selectedSearchPoint?.type === "address";
    if (isZUnconfirmed) {
      return `${getPointOfSaleName(zone, index)} · Modalità da scegliere`;
    }
    return getCampaignZoneQuoteLabel(zone, index);
  }, []);
  // Rinomina: tocca SOLO store_name del PV (updateZoneField riscriverebbe
  // anche qty/flyerQuantity top-level della zona attiva).
  const renamePointOfSale = useCallback((zoneId, value, commit = false) => {
    const raw = String(value ?? "").slice(0, STORE_NAME_MAX_LENGTH);
    const next = commit ? sanitizeStoreName(raw) : raw;
    setData(prev => {
      const zones = Array.isArray(prev.campaignZones) ? prev.campaignZones : [];
      if (!zones.some(z => z.id === zoneId && (z.store_name || "") !== next)) return prev;
      return { ...prev, campaignZones: zones.map(z => z.id === zoneId ? { ...z, store_name: next } : z) };
    });
  }, [setData]);
  const deletePointOfSale = useCallback(zoneId => {
    const zones = data.campaignZones || [];
    const idx = zones.findIndex(z => z.id === zoneId);
    if (idx === -1 || zones.length <= 1) return;
    const label = getCampaignZoneQuoteLabel(zones[idx], idx);
    if (typeof window !== "undefined" && typeof window.confirm === "function" && !window.confirm(`Eliminare "${label}" dalla campagna? Territorio e quantità di questo punto vendita verranno rimossi.`)) return;
    // Elimina + attiva il superstite in UN solo aggiornamento: lo stato di
    // lavoro del PV eliminato non resta mai caricato sul nuovo PV attivo.
    ++milanoSelectionRevisionRef.current;
    setData(prev => deleteAndActivatePointOfSale(prev, zoneId, { resolveCity: resolveCampaignZoneCity }) || prev);
  }, [data.campaignZones, resolveCampaignZoneCity, setData]);
  const selectCampaignZone = useCallback(zoneId => {
    if (!campaignZones.some(z => z.id === zoneId)) return;
    if (zoneId !== activeZoneIdRef.current) ++milanoSelectionRevisionRef.current;
    setData(prev => activatePointOfSale(prev, zoneId, { resolveCity: resolveCampaignZoneCity }));
  }, [campaignZones, resolveCampaignZoneCity, setData]);
  const gisSkeleton = (width = 54) => <span aria-hidden="true" style={{
    display: "inline-block",
    width,
    height: 11,
    borderRadius: 999,
    background: "linear-gradient(90deg, rgba(255,255,255,.08), rgba(255,255,255,.18), rgba(255,255,255,.08))",
    boxShadow: "0 0 18px rgba(255,255,255,.04)"
  }} />;
  const gisKpi = (value, width) => gisLoading ? gisSkeleton(width) : value;
  const isMultiMunicipalitySelection = searchMode === "municipality" && areaMode === "full_municipality" && selectedMunicipalityItems.length > 1;
  const hasConfirmedZoneForActiveSelection = searchMode === "cap" ? selectedCaps.length > 0 : searchMode === "municipality" ? Boolean(city || selectedMunicipalityItems.length > 0) : Boolean(city && (selectedComuni.length > 0 || selectedComune));
  const hasConfirmedCoverageMode = areaMode === "radius" ? radiusSelectionConfirmed : areaMode === "custom_zone" ? selected.length > 0 || selZones.length > 0 : areaMode === "cap" ? selectedCaps.length > 0 : usingMunicipalityFullCoverage;
  const hasValidCoverageGeometry = areaMode === "radius" ? Boolean(radiusSelectionConfirmed && radiusCenter && Number.isFinite(Number(radiusCenter.lat)) && Number.isFinite(Number(radiusCenter.lng)) && Number(radiusKm) > 0) : areaMode === "custom_zone" ? selZones.some(z => z.geometry || z.geometry_geojson || pickRealComuneGeometry(z)) : areaMode === "cap" ? selectedCaps.length > 0 : Boolean(municipalityBoundary || selZones.some(z => z.geometry || z.geometry_geojson || pickRealComuneGeometry(z)));
  const isCoverageCalculationComplete = (hasConfirmedCoverageMode || (hasUnconfirmedAddressPoint && selZones.length > 0)) && !gisLoading && !apiLoading && !gisTimedOut;
  const hasCoverageCalculationError = Boolean(apiError || activeComuneZeroData || milanoComuneNilInsufficient || addressSearchError);
  const primaryReachForGeometry = isResidentialStep2 ? Number(serviceKpis?.families || 0) : isMovementStep2 ? Number(serviceKpis?.poi || 0) : Number(serviceKpis?.businesses || 0);
  const isRadiusGeometryValid = areaMode !== "radius" || Boolean(radiusSelectionConfirmed && radiusCenter && Number.isFinite(Number(radiusCenter.lat)) && Number.isFinite(Number(radiusCenter.lng)) && Number(radiusKm) > 0 && hasValidCoverageGeometry && isCoverageCalculationComplete && primaryReachForGeometry > 0 && Number(requiredFlyers || 0) > 0 && !hasCoverageCalculationError);
  const isCampaignZoneReadyForGate = z => {
    if (z.id === data.activeZoneId) {
      const activeTerritoryReady = searchMode === "cap" ? selectedCaps.length > 0 : Boolean(city);
      return activeTerritoryReady && (isBusinessStep2 ? selectedOperationalPois.length > 0 : finalFlyersRounded > 0);
    }
    const savedTerritoryReady = z.searchMode === "cap" ? Boolean(z.selectedCaps?.length) : Boolean(z.city);
    return savedTerritoryReady && (isBusinessStep2 ? selectedOperationalPois.length > 0 : Number(z.assigned_flyers || z.finalFlyers || 0) > 0);
  };
  const step2ZonesReady = (data.campaignZones || []).length > 0 && (data.campaignZones || []).every(isCampaignZoneReadyForGate);
  // FASE 1 MULTI-ZONE: readiness della SOLA zona attiva (con una zona sola
  // coincide con step2ZonesReady). E' quella usata dal view model e salvata
  // sulla zona (readyForQuote): non deve dipendere dalle altre zone,
  // altrimenti una Zona 2 ancora vuota invaliderebbe la Zona 1 gia' completa.
  const activeZoneSelfReady = (data.campaignZones || []).some(z => z.id === data.activeZoneId && isCampaignZoneReadyForGate(z));
  const isAvailableQuantityPartial = Number(availableFlyers) > 0 && Number(requiredFlyers) > 0 && Number(availableFlyers) < Number(requiredFlyers);
  const coverageDecisionRequired = isAvailableQuantityPartial && !isMultiMunicipalitySelection;
  const coverageDecisionReady = !coverageDecisionRequired || isCoverageDecisionValid;
  const canonicalOmiRows = omiInfo?.available && Array.isArray(omiInfo?.values) ? omiInfo.values.filter(row => row?.typology && (row.min_value != null || row.max_value != null)) : [];
  const demographicReference = effectiveDemoData?.referenceYear ?? effectiveDemoData?.reference_year ?? null;
  const omiReference = canonicalOmiRows.find(row => row?.reference_period || row?.reference_year || row?.semester);
  const canonicalSourceRegistry = [{
    name: "Popolazione e famiglie residenti",
    source: effectiveDemoData?.source || "ISTAT / demographic_indicators",
    level: "Comune",
    year: demographicReference || "Non restituito",
    kind: "Dato ufficiale aggregato",
    method: "Lettura del record comunale più recente restituito dal dataset",
    reliability: effectiveDemoData ? "Alta" : "Non valutabile",
    limitation: "Non descrive il singolo NIL, civico o edificio.",
    connected: Boolean(effectiveDemoData)
  }, {
    name: "Famiglie/cassette distributibili",
    source: "Modello operativo VolantiniPro",
    level: isNilAnalysis ? "NIL/zona selezionata" : "Area selezionata",
    year: "Non applicabile",
    kind: "Stima interna",
    method: "Somma dei fabbisogni delle zone selezionate",
    reliability: requiredFlyers > 0 ? "Media" : "Non valutabile",
    limitation: "Stima operativa, non censimento di cassette postali.",
    connected: requiredFlyers > 0
  }, {
    name: "Edifici e destinazione d'uso",
    source: "Nessun dataset collegato",
    level: "—",
    year: "—",
    kind: "Non disponibile",
    method: "Nessun calcolo eseguito",
    reliability: "Non valutabile",
    limitation: "Non sono supportate affermazioni su condomini, villette, uffici o capannoni.",
    connected: false
  }, {
    name: "Quotazioni immobiliari OMI",
    source: "Agenzia delle Entrate — OMI",
    level: "Zona OMI",
    year: omiReference?.reference_period || omiReference?.reference_year || omiReference?.semester || "Non restituito",
    kind: "Dato ufficiale aggregato",
    method: "Valori distinti per ciascuna zona e tipologia restituita",
    reliability: canonicalOmiRows.length ? "Alta" : "Non valutabile",
    limitation: "Una zona OMI non rappresenta automaticamente l'intero comune.",
    connected: canonicalOmiRows.length > 0
  }, {
    name: "POI",
    source: poiSourceLabel,
    level: "Raggio/area interrogata",
    year: "Non restituito",
    kind: "Community data",
    method: "Conteggio dei POI restituiti dalla query corrente",
    reliability: pois.length > 0 ? "Media" : "Non valutabile",
    limitation: "I POI indicano attrazione potenziale, non flussi pedonali misurati.",
    connected: (isMovementStep2 || isBusinessStep2) && pois.length > 0
  }, {
    name: "Fermate e linee TPL",
    source: transportState?.sources?.length ? `GTFS programmato — ${transportState.sources.join(", ")}` : "Nessun feed GTFS restituito",
    level: "Raggio/area interrogata",
    year: "Non restituito",
    kind: "Orario programmato",
    method: "Fermate e linee restituite dal dataset GTFS configurato",
    reliability: transportState?.available ? "Alta" : "Non valutabile",
    limitation: "Non è un feed real-time e non misura presenze o ritardi.",
    connected: isMovementStep2 && Boolean(transportState?.available)
  }, {
    name: "Attività e aree produttive",
    source: isBusinessStep2 && pois.length > 0 ? `${poiSourceLabel} (tag POI)` : "Nessun censimento imprese/ATECO collegato",
    level: "Raggio/area interrogata",
    year: "Non restituito",
    kind: isBusinessStep2 && pois.length > 0 ? "Stima da POI" : "Non disponibile",
    method: isBusinessStep2 && pois.length > 0 ? "Conteggio tag commerciali restituiti" : "Nessun calcolo eseguito",
    reliability: isBusinessStep2 && pois.length > 0 ? "Bassa" : "Non valutabile",
    limitation: "Non è un censimento ATECO e non identifica in modo completo uffici, aree industriali o punti di consegna.",
    connected: isBusinessStep2 && pois.length > 0
  }, {
    name: "Score operativo",
    source: "Algoritmo interno VolantiniPro",
    level: "Configurazione corrente",
    year: "Non applicabile",
    kind: "Indicatore interno",
    method: "Somma pesata di componenti esplicitate nella sezione Score",
    reliability: Number.isFinite(Number(zoneVerdict?.score)) ? "Media" : "Non valutabile",
    limitation: "Non è un dato ufficiale né una previsione certa di risultato.",
    connected: Number.isFinite(Number(zoneVerdict?.score))
  }];
  const canonicalCityName = isRadiusMode && hasSearchPoint && selectedSearchPoint?.label ? selectedSearchPoint.label.trim() : isMultiMunicipalitySelection ? selectedMunicipalityDisplayLabel : city?.label || city?.name || selectedComuni?.[0]?.label || selectedComuni?.[0]?.name || selZones?.[0]?.name || activeCampaignZone?.cityName || null;
  const canonicalTerritoryLabel = areaMode === "radius" ? `Raggio ${radiusKm || radius} km${canonicalCityName ? ` da ${canonicalCityName}` : ""}` : areaMode === "custom_zone" ? canonicalCityName ? `${canonicalCityName} - ${selZones.map(zone => zone.name).filter(Boolean).join(", ")}` : "NIL / quartiere" : areaMode === "cap" ? "CAP selezionati" : isMultiMunicipalitySelection ? selectedMunicipalityDisplayLabel : canonicalCityName ? `${canonicalCityName} · comune completo` : "Comune completo";
  const canonicalCoverageContext = areaMode === "radius" ? "fabbisogno operativo del raggio" : areaMode === "full_municipality" && !isMultiMunicipalitySelection ? "fabbisogno operativo del Comune" : "fabbisogno operativo delle zone selezionate";
  const canonicalAllocationRows = isResidentialStep2 ? zonesAllocation : isMovementStep2 ? selectedOperationalPois.length > 0 ? selectedOperationalPois.map((point, index) => {
    const sameOperatorPoints = selectedOperationalPois.filter(item => item.operatorNumber === point.operatorNumber).length || 1;
    const assignedQuantity = Math.round(Math.max(1, Number(point.serviceDurationHours || serviceDurationForStep2)) * H2H_FLYERS_PER_PROMOTER_HOUR / sameOperatorPoints);
    return {
      ...point,
      id: point.id,
      name: `Promoter ${point.operatorNumber} · ${point.name}`,
      priorityRank: index + 1,
      requiredQuantity: assignedQuantity,
      assignedQuantity
    };
  }) : step1OperationalPoints.map((point, index) => ({
    ...point,
    id: point.id || `promoter_${index + 1}`,
    name: `Promoter ${point.promoterNumber || index + 1} · ${point.label || point.location || "Punto operativo"}`,
    priorityRank: point.promoterNumber || index + 1,
    requiredQuantity: Number.isFinite(Number(point.assignedQuantity)) ? Number(point.assignedQuantity) : null,
    assignedQuantity: Number.isFinite(Number(point.assignedQuantity)) ? Number(point.assignedQuantity) : null
  })) : (businessMaterialPlan?.rows || []).map((activity, index) => ({
    ...activity,
    id: activity.id || `activity_${index + 1}`,
    name: activity.name || activity.label || `Attività ${index + 1}`,
    priorityRank: index + 1,
    requiredQuantity: activity.copies,
    assignedQuantity: activity.copies
  }));
  const canonicalServiceData = {
    available: isResidentialStep2 ? Number(serviceKpis?.families) > 0 : isMovementStep2 ? canonicalAllocationRows.length > 0 : selectedOperationalPois.length > 0,
    kpis: {
      ...serviceKpis,
      density: zoneDensity || null,
      coverage: operationalCoveragePercent,
      recommendedFlyers: requiredFlyers,
      operatorCount: isBusinessStep2 ? businessOperationalPlan?.recommendedOperators ?? null : isMovementStep2 ? operatorCountForPoiAssignment : null,
      selectedPointCount: selectedOperationalPois.length,
      selectedOperationalPois,
      poiAssignments,
      distributionTargets: distributionTargetSelection,
      operationalPoints: isMovementStep2 ? step1OperationalPoints : [],
      operatorSchedules: isMovementStep2 ? operatorSchedules : [],
      businessMaterialPlan: isBusinessStep2 ? businessMaterialPlan : null,
      businessOperationalPlan: isBusinessStep2 ? businessOperationalPlan : null,
      materialsRequired: isBusinessStep2 ? businessMaterialPlan?.materialsRequired ?? null : null,
      materialsRemaining: isBusinessStep2 ? businessMaterialPlan?.materialsRemaining ?? null : null,
      materialsMissing: isBusinessStep2 ? businessMaterialPlan?.materialsMissing ?? null : null
    },
    operationalPoints: isMovementStep2 ? step1OperationalPoints : [],
    operatorSchedules: isMovementStep2 ? operatorSchedules : [],
    selectedPois: isMovementStep2 ? selectedOperationalPois : [],
    materialPlan: isBusinessStep2 ? businessMaterialPlan : null,
    operationalPlan: isBusinessStep2 ? businessOperationalPlan : null,
    competitorCount: isBusinessStep2 ? serviceKpis?.competitors ?? null : null
  };
  const step2TruthModel = buildStep2TruthModel({
    rawData: {
      territorialAnalysis: apiData || null,
      demographics: effectiveDemoData || null,
      omi: canonicalOmiRows,
      pois: isMovementStep2 || isBusinessStep2 ? pois : [],
      transport: isMovementStep2 ? transportState : null
    },
    userSelections: {
      areaMode,
      searchMode,
      radiusKm: radiusKm || radius || null,
      coverageDecision: coverageDecision || "keepCurrent",
      manualFlyers: coverageDecision === "manual" ? manualFlyersNumber : null,
      selectedMunicipalities: selectedMunicipalitySummary,
      selectedNils,
      selectedCaps,
      selectedPoiIds: selectedOperationalPois.map(point => point.id)
    },
    availability: {
      territorialData: hasUsableAllocationData,
      demographics: Boolean(effectiveDemoData),
      economy: canonicalOmiRows.length > 0,
      mobility: isMovementStep2 && Boolean(pois.length > 0 || transportState?.available),
      business: isBusinessStep2 && selectedOperationalPois.length > 0,
      nil: isResidentialStep2 && selectedNils.length > 0,
      pois: (isMovementStep2 || isBusinessStep2) && pois.length > 0
    },
    sourceMetadata: canonicalSourceRegistry,
    territory: {
      label: canonicalTerritoryLabel,
      modeLabel: canonicalCoverageContext,
      areaMode
    },
    territories: selectedMunicipalitySummary,
    service: {
      key: isResidentialStep2 ? "d2d" : isMovementStep2 ? "h2h" : "b2b",
      title: isResidentialStep2 ? "Door to Door" : isMovementStep2 ? "Hand to Hand" : "Distribuzione presso attività e aziende"
    },
    serviceData: canonicalServiceData,
    insertedQuantity: Number.isFinite(Number(flyerQuantityFromStep1)) ? Number(flyerQuantityFromStep1) : null,
    currentQuantity: Number.isFinite(Number(finalFlyers)) ? Number(finalFlyers) : null,
    baseRequirement: isResidentialStep2 ? Number.isFinite(Number(serviceKpis?.families)) ? Number(serviceKpis.families) : null : requiredFlyers,
    recommendedRequirement: requiredFlyers,
    allocation: canonicalAllocationRows,
    zones: selZones,
    nils: selectedNils,
    pois: isMovementStep2 ? selectedOperationalPois : [],
    activities: isBusinessStep2 ? selectedOperationalPois : [],
    availableZoneCount: isResidentialStep2 ? (hasUnconfirmedAddressPoint ? (selZones.length || 1) : availableNils.length || summaryComuniStats?.total || canonicalAllocationRows.length || null) : canonicalAllocationRows.length || null,
    dailyCapacity: isResidentialStep2 ? D2D_DAILY_CAPACITY : null,
    operatorCount: isBusinessStep2 ? businessOperationalPlan?.recommendedOperators ?? null : null,
    operatorDays: isBusinessStep2 ? businessOperationalPlan?.operatorDays ?? null : null,
    calendarDays: isBusinessStep2 ? businessOperationalPlan?.calendarDuration ?? null : null,
    calculationStatus: isCoverageCalculationComplete && !hasCoverageCalculationError && hasUsableAllocationData && requiredFlyers != null ? "ready" : "unavailable",
    unavailableReason: !hasUsableAllocationData ? "Dati territoriali o selezione operativa non disponibili." : hasCoverageCalculationError ? "Calcolo territoriale non disponibile." : null,
    score: zoneVerdict?.score,
    confidenceInputs: {
      coverage: {
        available: requiredFlyers > 0 && zonesAllocation.length > 0 ? 3 : 0,
        total: 3,
        limitation: requiredFlyers > 0 ? null : "Fabbisogno o allocazione non disponibili."
      },
      demographics: {
        available: effectiveDemoData ? 1 : 0,
        total: 1
      },
      buildings: {
        available: 0,
        total: 1,
        limitation: "Dataset edifici e DUSAF non collegati."
      },
      economy: {
        available: canonicalOmiRows.length > 0 ? 1 : 0,
        total: 2,
        limitation: "La copertura economica dipende dai dati OMI effettivamente restituiti; reddito e OMI hanno livelli distinti."
      },
      mobility: {
        available: (pois.length > 0 ? 1 : 0) + (transportState?.available ? 1 : 0),
        total: 2,
        limitation: "POI e GTFS programmato non equivalgono a flussi pedonali misurati."
      },
      business: {
        available: isBusinessStep2 && pois.length > 0 ? 1 : 0,
        total: 3,
        limitation: "Censimento ATECO, aree produttive e punti di consegna non sono collegati."
      },
      recommendation: {
        available: canonicalSourceRegistry.filter(source => source.connected).length,
        total: canonicalSourceRegistry.length
      }
    }
  });
  const step2ViewModel = buildStep2ViewModel({
    truthModel: step2TruthModel,
    areaMode,
    cityName: canonicalCityName,
    radiusKm: radiusKm || radius || null,
    isNilAnalysis,
    territoryPluralLabel,
    selectedComuniCount: Math.max((selectedComuni || []).length, searchMode === "municipality" && !isNilAnalysis ? selZones.length : 0, (targetComuniList || []).length),
    selectedMunicipalities: selectedMunicipalitySummary,
    selectedNilNames: areaMode === "custom_zone" ? selZones.map(z => z.name) : [],
    radiusCenterSource,
    usingMunicipalityFullCoverage,
    hasConfirmedZone: hasConfirmedZoneForActiveSelection,
    hasValidGeometry: areaMode === "radius" ? isRadiusGeometryValid : hasValidCoverageGeometry,
    isCalculationComplete: isCoverageCalculationComplete,
    hasCalculationError: hasCoverageCalculationError,
    hasConfirmedCoverageMode,
    hasConfirmedRadius: radiusSelectionConfirmed,
    selectedSearchPoint: selectedSearchPoint || null,
    coverageDecision: coverageDecision || "keepCurrent",
    manualFlyers: manualFlyersNumber || allocationFlyers || null,
    assignedFlyersTotal: assignedFlyersTotal || allocationFlyers || null,
    step2ZonesReady: activeZoneSelfReady,
    coverageDecisionReady,
    coverageDecisionRequired,
    allocationStatus,
    gisTimedOut,
    gisLoading,
    availableNilCount: step2TruthModel.zones.available,
    containingNil: containingNil || addressPreviewNilZones?.main || (hasUnconfirmedAddressPoint && selZones?.[0] ? { code: selZones[0].nilCode || selZones[0].nil_code || selZones[0].id, name: selZones[0].name } : null),
    containingNilCandidates: addressPreviewNilZones?.containingCandidates || [],
    intersectedNilCount: intersectedNils.length,
    selectedNilCount: selectedNils.length
  });
  const operationalSelectionReady = isResidentialStep2 || isMovementStep2 && (pois.length > 0 ? selectedOperationalPois.length > 0 : step1OperationalPoints.length > 0) || isBusinessStep2 && selectedOperationalPois.length > 0;
  const residualDecisionMade = nilResidualContext && Boolean(coverageStrategy) && String(coverageStrategy).startsWith("residual_");
  const residualBlocksContinue = residualDecisionPending;
  // Gate della zona ATTIVA: D2D conserva il vincolo territoriale, H2H usa i
  // punti operativi (non il fabbisogno residenziale), Business usa i POI.
  // Non permettere di confermare una campagna multi-comune con famiglie
  // mancanti: le righe sintetiche a zero non sono dati territoriali validi.
  const missingMultiComuneNames = isResidentialStep2 && computedSelectionScope === "multi"
    ? selectedMunicipalitySummary.filter(item => {
        const name = normalizeMunicipalityName(item.name);
        const code = String(item.istat_code || "");
        return !selZones.some(zone => {
          if (!zone || zone.isFallback || !(Number(zone.families) > 0) || !(getZoneFullCoverageFlyers(zone) > 0)) return false;
          const isNil = Boolean(zone.isNil || zone.territoryLevel === "nil" || zone.nilCode || zone.nil_code);
          if (isNil) return name === "milano";
          const zoneCode = String(zone.municipality_code || zone.comune_code || zone.istat_code || "");
          return (code && zoneCode && code === zoneCode) || normalizeMunicipalityName(zone.name) === name;
        });
      }).map(item => item.name)
    : [];
  const activeZoneQuoteReady = isBusinessStep2 ? activeZoneSelfReady && operationalSelectionReady && !gisLoading && !gisTimedOut : isMovementStep2 ? canContinueHandToHand({
    hasTerritory: Boolean(city),
    zoneReady: activeZoneSelfReady,
    pointsFound: pois.length,
    pointsSelected: selectedOperationalPois.length,
    step1Points: step1OperationalPoints.length,
    radiusMode: isRadiusMode,
    radiusConfirmed: radiusSelectionConfirmed,
    radiusKm,
    radiusCenter,
    loading: poiLoading
  }) : missingMultiComuneNames.length === 0 && !residualBlocksContinue && (residualDecisionMade || !step2ViewModel.ctaDisabled) && activeZoneSelfReady && operationalSelectionReady && (residualDecisionMade || coverageDecisionReady) && (residualDecisionMade || !coverageDecisionRequired || allocationStatus === "success");
  // FASE 1 MULTI-ZONE: ogni zona NON attiva deve essere stata validata con lo
  // stesso gate mentre era attiva (readyForQuote, scritto sotto). Con una sola
  // zona otherCampaignZones e' vuoto -> canContinueCalendar === gate di produzione.
  const otherCampaignZones = (data.campaignZones || []).filter(z => z.id !== data.activeZoneId);
  const blockingCampaignZoneIndex = (data.campaignZones || []).findIndex(z => z.id !== data.activeZoneId && z.readyForQuote !== true);
  const blockingCampaignZone = blockingCampaignZoneIndex >= 0 ? data.campaignZones[blockingCampaignZoneIndex] : null;
  // Pricing/payload multi-zona sono implementati solo per Door to Door:
  // per gli altri servizi bloccare esplicitamente invece di scartare zone.
  const multiZoneServiceUnsupported = otherCampaignZones.length > 0 && svcType !== "d2d";
  const canContinueCalendar = activeZoneQuoteReady && step2ZonesReady && !blockingCampaignZone && !multiZoneServiceUnsupported;
  const activeZoneKpiSnapshot = buildZoneKpiSnapshot({
    serviceKpis: projectStep2LegacyAliases(step2TruthModel).serviceKpis,
    requiredFlyers: step2TruthModel.quantity?.recommendedRequirement ?? null,
    finalFlyers: step2TruthModel.quantity?.current ?? null,
    areaMode,
    analysisLevel: activeAnalysisLevel,
    radiusCenter: isRadiusMode ? radiusCenter : null,
    radiusKm: isRadiusMode ? radiusKm : null,
    municipalityNames: isRadiusMode ? radiusMunicipalityRows.map(row => row.name) : null
  });
  const activeZoneHasTerritory = searchMode === "cap" ? selectedCaps.length > 0 : Boolean(city);
  const activeZoneReadyForQuote = Boolean(activeZoneQuoteReady && activeZoneHasTerritory && !gisLoading && !apiLoading);
  const activeZoneSnapshotForSave = activeZoneHasTerritory ? activeZoneKpiSnapshot : null;
  const activeZoneSnapshotKey = `${activeZoneReadyForQuote}|${JSON.stringify(activeZoneSnapshotForSave)}`;
  useEffect(() => {
    if (!data.activeZoneId || localZoneId !== data.activeZoneId) return;
    // ISOLAMENTO PV: readiness/KPI mai calcolati su un'analisi di un altro PV.
    if (!analysisOwnedByActiveZone) return;
    // KPI e readiness appartengono al PV per cui sono stati calcolati.
    const ownerZoneId = data.activeZoneId;
    setData(prev => {
      if (prev.activeZoneId !== ownerZoneId) return prev;
      const zones = Array.isArray(prev.campaignZones) ? prev.campaignZones : [];
      const zoneIndex = zones.findIndex(z => z.id === ownerZoneId);
      if (zoneIndex === -1) return prev;
      const currentZone = zones[zoneIndex];
      if (currentZone.readyForQuote === activeZoneReadyForQuote && JSON.stringify(currentZone.kpiSnapshot || null) === JSON.stringify(activeZoneSnapshotForSave)) return prev;
      const nextZones = [...zones];
      nextZones[zoneIndex] = { ...currentZone, readyForQuote: activeZoneReadyForQuote, kpiSnapshot: activeZoneSnapshotForSave };
      return { ...prev, campaignZones: nextZones };
    });
  }, [data.activeZoneId, localZoneId, analysisOwnedByActiveZone, activeZoneSnapshotKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const campaignZonesOverview = useMemo(() => summarizeCampaignZones(data.campaignZones), [data.campaignZones]);
  // Same canonical plan as Step 4, not the preliminary single-PV GIS estimates.
  const multiPvQuotePlan = useMemo(() => svcType === "d2d" && campaignZonesOverview.isMultiZone && campaignZonesOverview.allZonesReady && activeZoneReadyForQuote && analysisOwnedByActiveZone && !gisLoading && !apiLoading
    ? buildMultiPvTerritoryPlan(campaignZonesOverview, data.multiPvManualOwners || {})
    : null, [svcType, campaignZonesOverview, activeZoneReadyForQuote, analysisOwnedByActiveZone, gisLoading, apiLoading, data.multiPvManualOwners]);
  const step2ConfigReady = !isBusinessStep2 && canContinueCalendar && residualDecisionMade;
  const continueLabel = missingMultiComuneNames.length > 0
    ? `Dati territoriali mancanti: ${missingMultiComuneNames.join(", ")}`
    : activeZoneQuoteReady && multiZoneServiceUnsupported
    ? "Più zone disponibili solo per Door to Door"
    : activeZoneQuoteReady && blockingCampaignZone
    ? `Completa ${getCampaignZoneQuoteLabel(blockingCampaignZone, blockingCampaignZoneIndex)} per continuare`
    : residualBlocksContinue
    ? (coverageStrategy === "residual_manual" ? "Seleziona una zona sulla mappa" : "Scegli dove assegnare i volantini residui")
    : (isMovementStep2 && canContinueCalendar ? "Continua allo Step 3" : residualDecisionMade ? "Continua allo Step 3" : (step2ViewModel.ctaLabel || "Continua allo Step 3"));

  const assistantSnapshot = buildTerritorialAiSnapshot({
    truthModel: step2TruthModel,
    viewModel: step2ViewModel,
    loading: Boolean(apiLoading || gisLoading),
    error: Boolean(apiError || gisTimedOut || hasCoverageCalculationError)
  });
  const assistantContext = buildQuoteAssistantStep2Context(assistantSnapshot, data, {
    coverageMode: areaMode,
    comune: selectedComuni?.[0]?.label || selectedComuni?.[0]?.name || canonicalCityName || data.cityName || data.comune,
    provincia: selectedComuni?.[0]?.provincia || selectedComuni?.[0]?.province || selectedComune?.provincia || selectedComune?.prov || data.provincia,
    localita: selectedComune?.localita || selectedComune?.frazione || selectedComuni?.[0]?.localita || data.localita || data.frazione,
    frazione: selectedComune?.localita || selectedComune?.frazione || selectedComuni?.[0]?.frazione || data.localita || data.frazione,
    indirizzo: selectedSearchPoint?.label || selectedSearchPoint?.display_name || data.address || data.indirizzo,
    lat: selectedSearchPoint?.lat ?? (typeof centerLat === "number" ? centerLat : null),
    lng: selectedSearchPoint?.lng ?? (typeof centerLng === "number" ? centerLng : null),
    radiusKm: radiusKm || radius || data.radiusKm || data.radius,
    selectedNils: Array.isArray(selectedNils) ? selectedNils.map((n) => (typeof n === "string" ? n : n?.name || n?.label || n?.nil_name)).filter(Boolean) : [],
    availableNils: step2TruthModel.zones.available,
    quantitaInserita: manualFlyersNumber || allocationFlyers || data.flyerQuantity || data.qty,
    famiglie: step2TruthModel.d2d?.kpis?.families || serviceKpis?.families || assistantSnapshot?.metrics?.families,
    recommendedQuantity: step2TruthModel.quantity?.recommendedRequirement || assistantSnapshot?.quantity?.recommended,
    coveragePct: step2TruthModel.coverage?.operationalPct ?? assistantSnapshot?.metrics?.residentialCoveragePct,
    zonesCount: step2TruthModel.zones?.selected ?? (selZones?.length || 1),
    selectedZones: step2TruthModel.territory?.selectedNames ?? (selectedComuni?.[0]?.label ? [selectedComuni[0].label] : []),
    quantityMissing: step2TruthModel.quantity?.shortage ?? assistantSnapshot?.quantity?.shortage ?? 0,
    quantitySurplus: step2TruthModel.quantity?.surplus ?? assistantSnapshot?.quantity?.surplus ?? 0,
    territorialDataUnavailable: Boolean(apiError || gisTimedOut || assistantSnapshot?.state === "unavailable" || assistantSnapshot?.state === "missing"),
    reportKpis: serviceKpis || assistantSnapshot?.metrics,
    priorityMode: allocationMode || "auto",
    ctaStep3Enabled: canContinueCalendar,
    reasonCtaDisabled: !canContinueCalendar ? (step2ViewModel?.ctaReasonDisabled || (gisLoading ? "Caricamento dati territoriali in corso" : !step2ZonesReady ? "Seleziona una zona per continuare" : "Completa la configurazione territoriale per continuare")) : null,
    error: Boolean(apiError || gisTimedOut || hasCoverageCalculationError),
    fallbackActive: Boolean(apiError || gisTimedOut || gisLoading),
  });
  const assistantContextKey = JSON.stringify(assistantContext);
  useEffect(() => {
    onAssistantContextChange?.(assistantContext);
  }, [onAssistantContextChange, assistantContextKey]);
  const step2CoveragePctLabel = step2TruthModel.coverage.operationalPct == null ? null : formatPercentIT(step2TruthModel.coverage.operationalPct, Number.isInteger(step2TruthModel.coverage.operationalPct) ? 0 : 1);
  const step2CoverageFullLabel = step2CoveragePctLabel ? `${step2CoveragePctLabel} del fabbisogno operativo` : null;
  // Shared, single-decimal, formatPercentIT-formatted coverage percentage —
  // every banner/sentence in Step 2 reads this instead of re-deriving its own
  // (previously mismatched, e.g. "22%" here vs "21,6%" in the sidebar).
  // Dal click fino ai numeri pronti: richiesta in corso, risposta non ancora
  // adottata dal PV o allocazione non ancora calcolata. Non e' un errore.
  const step2CalculationInProgress = Boolean(city && hasConfirmedCoverageMode && !isGisFailed && !territorialDataUnavailable && !hasCoverageCalculationError && (gisLoading || apiLoading || apiPending || !hasUsableAllocationData));
  const sharedCoveragePctText = isCoverageCalculationComplete && !hasCoverageCalculationError && hasUsableAllocationData && !territorialDataUnavailable
    ? step2CoveragePctLabel ?? (radiusAdvisoryData?.covPct != null ? formatPercentIT(radiusAdvisoryData.covPct, Number.isInteger(radiusAdvisoryData.covPct) ? 0 : 1) : serviceKpis?.coverage != null ? formatPercentIT(serviceKpis.coverage, Number.isInteger(serviceKpis.coverage) ? 0 : 1) : null)
    : null;
  const step2RequirementContextLabel = step2TruthModel.territory.modeLabel || "fabbisogno operativo delle zone selezionate";
  const isCoverageConfigurationValid = step2ViewModel.isCoverageConfigurationValid;
  if (isStep2DebugEnabled() && typeof window !== "undefined") {
    const apiNils = Array.isArray(apiData?.nil_breakdown) ? apiData.nil_breakdown : [];
    const apiNilsWithGeometry = apiNils.filter(z => Boolean(z?.geometry_geojson || z?.geometry || z?.geojson));
    window.__VOLANTINIPRO_STEP2_STATE__ = {
      radiusMunicipalityRows,
      canonicalSelectedIds: [...selected],
      nilManualMode,
      url: window.location.href,
      areaMode,
      searchMode,
      activeAreaTab,
      radiusKm: radiusKm || radius || null,
      selectedSearchPoint: selectedSearchPoint || null,
      addressLabel: selectedSearchPoint?.label || selectedSearchPoint?.display_name || null,
      coordinates: selectedSearchPoint ? {
        lat: selectedSearchPoint.lat,
        lng: selectedSearchPoint.lng
      } : null,
      coverageDecision,
      finalFlyers: finalFlyersRounded,
      availableFlyers,
      requiredFlyers,
      allocation: zonesAllocation,
      truthModel: step2TruthModel,
      availableNils,
      intersectedNils,
      selectedNils,
      selectedNil: selectedNils,
      containingNil: containingNil || addressPreviewNilZones?.main || null,
      containingNilCandidates: addressPreviewNilZones?.containingCandidates || [],
      requiresExplicitNilChoice: Boolean(addressPreviewNilZones?.requiresExplicitNilChoice),
      apiNilCount: apiNils.length,
      apiNilWithGeometryCount: apiNilsWithGeometry.length,
      step2MapZonesCount: Array.isArray(mapCoverageZones) ? mapCoverageZones.length : 0,
      step2MapNilZonesCount: Array.isArray(mapCoverageZones) ? mapCoverageZones.filter(z => z?.isNil || z?.territoryLevel === "nil").length : 0,
      zonesInRadiusCount: Array.isArray(zonesInRadius) ? zonesInRadius.length : 0,
      selZonesCount: Array.isArray(selZones) ? selZones.length : 0,
      cityReady: Boolean(city),
      activeZoneId: data.activeZoneId,
      campaignZones: (data.campaignZones || []).map(zone => ({
        id: zone.id,
        cityReady: Boolean(zone.city),
        assigned: zone.assigned_flyers,
        finalFlyers: zone.finalFlyers
      })),
      step2ZonesReady,
      hasConfirmedZoneForActiveSelection,
      hasConfirmedCoverageMode,
      hasValidCoverageGeometry,
      isCoverageCalculationComplete,
      hasCoverageCalculationError,
      viewModelCoverageReason: step2ViewModel.coverageStatusReason,
      canContinueCalendar,
      ctaDisabled: step2ViewModel.ctaDisabled,
      ctaLabel: continueLabel,
      coverageDecisionReady,
      coverageDecisionRequired,
      allocationStatus
    };
  }
  if (import.meta.env.DEV && isResidentialStep2 && normalizeMunicipalityName(selectedMunicipality) === "milano") {
    const nilCards = isNilAnalysis ? selZones : [];
    console.log("[STEP2_MILANO_AREA_MODE]", {
      activeAreaTab,
      areaMode,
      selectedComune: selectedComune?.name || selectedComune?.label || null,
      radiusKm,
      isLargeCity: requestedAnalysisLevel === "nil",
      isNilAnalysis,
      primarySource: step2ViewModel.primarySource,
      primaryAreaLabel: step2ViewModel.primaryAreaLabel,
      nilCount: nilCards.length,
      nilNames: nilCards.map(n => n.name),
      firstNilName: nilCards[0]?.name || null,
      firstNilFamilies: nilCards[0]?.families ?? null,
      firstNilRecommendedFlyers: nilCards[0]?.flyersMin ?? null
    });
    console.log("[MILANO_COMUNE_COMPLETE_CHECK]", {
      activeAreaTab,
      areaMode,
      selectedComune: selectedComune?.name || selectedComune?.label || null,
      requestedAnalysisLevel,
      effectiveRadiusKm,
      nilBreakdownLength: Array.isArray(apiData?.nil_breakdown) ? apiData.nil_breakdown.length : null,
      selZonesLength: selZones?.length ?? 0,
      nilNames: (apiData?.nil_breakdown || []).slice(0, 20).map(z => z.nil_name || z.comune_name),
      primarySource: step2ViewModel.primarySource,
      primaryFamiliesValue: step2ViewModel.primaryFamiliesValue,
      recommendedFlyersValue: step2ViewModel.recommendedFlyersValue,
      milanoComuneNilInsufficient
    });
    console.log("[MILANO_MODE_SOURCE_DEBUG]", {
      activeAreaTab,
      areaMode,
      radiusKm,
      effectiveRadiusKm,
      selectedComune: selectedComune?.name || selectedComune?.label || null,
      nilBreakdownLength: Array.isArray(apiData?.nil_breakdown) ? apiData.nil_breakdown.length : null,
      selZonesLength: selZones?.length ?? 0,
      primarySource: step2ViewModel.primarySource,
      primaryFamiliesValue: step2ViewModel.primaryFamiliesValue,
      recommendedFlyersValue: step2ViewModel.recommendedFlyersValue,
      coverageBoxTotalValue: municipalityTotalFamilies,
      nilNames: (selZones || []).slice(0, 10).map(z => z.name)
    });
    if (isRadiusMode) {
      const distances = (selZones || []).map(z => {
        const centroid = geoJsonApproxCentroid(z.geometry);
        return centroid && radiusCenter ? haversineKm(radiusCenter.lat, radiusCenter.lng, centroid.lat, centroid.lng) : null;
      }).filter(Number.isFinite);
      console.log("[STEP2_RADIUS_NIL_CHECK]", {
        radiusKm,
        nilCount: selZones?.length ?? 0,
        totalFamilies: serviceKpis?.families ?? 0,
        recommendedFlyers: step2ViewModel.recommendedFlyersValue,
        nilNames: (selZones || []).slice(0, 20).map(z => z.name),
        maxDistanceKm: distances.length ? Math.round(Math.max(...distances) * 10) / 10 : null,
        source: "radius"
      });
      console.log("[STEP2_RADIUS_CENTER_DEBUG]", {
        inputValue: search,
        activeAreaTab,
        areaMode,
        selectedComune: selectedComune?.name || selectedComune?.label || null,
        selectedSearchPoint,
        selectedComuneCenter: city ? {
          lat: city.lat,
          lng: city.lng
        } : null,
        resolvedRadiusCenter: radiusCenter,
        radiusCenterSource,
        radiusKm
      });
    }
    if (selectedSearchPoint) {
      console.log("[STEP2_ADDRESS_MODE_DEBUG]", {
        activeAreaTab,
        selectedComune: selectedComune?.name || selectedComune?.label || null,
        selectedSearchPoint,
        selectedSearchPointType: selectedSearchPoint?.type || null,
        radiusKm,
        radiusCenterSource,
        primarySource: step2ViewModel.primarySource,
        primaryAreaLabel: step2ViewModel.primaryAreaLabel,
        usingMunicipalityFullCoverage
      });
    }
    if (isComuneMode) {
      console.log("[STEP2_ADDRESS_GATE_CHECK]", {
        activeAreaTab,
        selectedSearchPoint,
        selectedSearchPointType: selectedSearchPoint?.type || null,
        addressFullCoverageConfirmed,
        nilMode: nilManualMode,
        hasUnconfirmedAddressPoint,
        zonesInRadiusLength: zonesInRadius?.length ?? 0,
        primarySource: step2ViewModel.primarySource,
        shouldShowAddressDecisionBox: hasUnconfirmedAddressPoint
      });
    }
  }
  const renderComunePanel = () => (<Step2ComunePanel simplifiedMilano={milanoClientView}
        activeCampaignZone={activeCampaignZone}
        activeComuneZeroData={activeComuneZeroData}
        addressPreviewNilZones={addressPreviewNilZones}
        addressSearchError={addressSearchError}
        allocationMode={allocationMode}
        analysisError={analysisError}
        analysisLoading={analysisLoading}
        areaMode={areaMode}
        availableFlyers={availableFlyers}
        businessMetrics={businessMetrics}
        city={city}
        col={col}
        comuniPriorityOrder={comuniPriorityOrder}
        containingNil={containingNil}

        coverageDecision={coverageDecision}
        coverageStrategy={coverageStrategy}
        debugStep2Log={debugStep2Log}

        flyerQuantityFromStep1={flyerQuantityFromStep1}

        getComuneColor={getComuneColor}
        getCoverageStatus={getCoverageStatus}
        handleNext={handleNext}
        hasAtLeastOne={hasAtLeastOne}
        hasSearchPoint={hasSearchPoint}
        hasSurplus={hasSurplus}
        hasUnconfirmedAddressPoint={hasUnconfirmedAddressPoint}

        isBusinessStep2={isBusinessStep2}

        isComuneMode={isComuneMode}
        isCoverageDecisionValid={isCoverageDecisionValid}
        isInvalid={isInvalid}
        isMilanoComuneCollapsible={isMilanoComuneCollapsible}
        isMobile={isMobile}
        isMovementStep2={isMovementStep2}
        isNilAnalysis={isNilAnalysis}
        isPartial={isPartial}
        isRadiusMode={isRadiusMode}
        isResidentialStep2={isResidentialStep2}
        manualAssignments={manualAssignments}
        manualFlyers={manualFlyers}
        marginalResidentialZones={marginalResidentialZones}
        marginalZoneCoverage={marginalZoneCoverage}
        marginalZoneFamilies={marginalZoneFamilies}
        milanoComuneNilInsufficient={milanoComuneNilInsufficient}
        missingFlyers={missingFlyers}
        movePriorityZone={movePriorityZone}

        municipalityTotalFamilies={municipalityTotalFamilies}
        municipalityTotalFamiliesLabel={municipalityTotalFamiliesLabel}
        municipalityTotalFamiliesRowLabel={municipalityTotalFamiliesRowLabel}
        nilManualMode={nilManualMode}
        nilUnavailable={nilUnavailable}


        primaryCoveredZones={primaryCoveredZones}

        radius={radius}
        radiusKm={radiusKm}
        remainingFlyers={remainingFlyers}
        requiredFlyers={requiredFlyers}

        resolveMilanoCity={resolveMilanoCity}
        searchMode={searchMode}
        selected={selected}
        selZones={selZones}
        selectCoverageQuantityDecision={selectCoverageQuantityDecision}
        selectedAreaFamiliesLabel={selectedAreaFamiliesLabel}
        selectedCaps={selectedCaps}
        selectedNils={selectedNils}
        selectedSearchPoint={selectedSearchPoint}
        serviceKpis={serviceKpis}
        setAddressFullCoverageConfirmed={setAddressFullCoverageConfirmed}
        setAddressSearchError={setAddressSearchError}
        setAllocationMode={setAllocationMode}
        setCity={setCity}
        setCoverageDecision={setCoverageDecision}
        setCoverageStrategy={setCoverageStrategy}
        setData={setData}
        setDropOpen={setDropOpen}
        setNilManualMode={setNilManualMode}
        setPartialCoverageConfirmed={setPartialCoverageConfirmed}
        setRequestedAnalysisLevel={() => {}}
        setSearch={setSearch}
        setSelected={setSelected}
        setSelectedComuni={setSelectedComuni}
        setSelectedSearchPoint={setSelectedSearchPoint}
        setShowMarginalZones={setShowMarginalZones}
        setShowMilanoNilList={setShowMilanoNilList}
        setZoneListSort={setZoneListSort}
        sharedCoveragePctText={sharedCoveragePctText}
        shouldGroupMarginalZones={shouldGroupMarginalZones}
        showMarginalZones={showMarginalZones}
        showMilanoNilList={showMilanoNilList}
        showTerritoryData={showTerritoryData}
        startManualPinSelection={startManualPinSelection}
        step2CoverageFullLabel={step2CoverageFullLabel}
        step2RequirementContextLabel={step2RequirementContextLabel}
        step2TruthModel={step2TruthModel}
        step2ViewModel={step2ViewModel}
        summaryComuniStats={summaryComuniStats}
        surplusFlyers={surplusFlyers}
        switchToComuneMode={switchToComuneMode}
        switchToRadiusMode={switchToRadiusMode}
        switchToNilMode={switchToNilMode}
        coverageMode={coverageMode}
        coverageAddress={coverageAddress}
        territorialDataUnavailable={territorialDataUnavailable}
        territorySingularLabel={territorySingularLabel}
        toggleZone={toggleZone}
        nilResidual={{ active: residualDecisionPending, anchorName: selZones[0]?.name || "", proposal: nilResidualProposal, strategy: coverageStrategy, onChoose: chooseResidualStrategy }}
        totalAssigned={totalAssigned}
        updateActiveRadius={updateActiveRadius}
        updateManual={updateManual}
        updateManualFlyersQuantity={updateManualFlyersQuantity}
        zCap={zCap}
        zoneCoveragePctForBox={zoneCoveragePctForBox}
        zoneListSort={zoneListSort}
        zoneListSourceCount={zoneListSourceCount}
        zoneRowsForList={milanoFilteredZoneRows}
        zonesAllocation={zonesAllocation}
        zonesInRadius={zonesInRadius}
      />);
  return <div className={milanoClientView ? "vp-milano-client" : undefined} style={{
    maxWidth: 1280,
    margin: "0 auto",
    padding: "34px clamp(16px, 4vw, 32px) 160px",
    background: C.navyMid,
    minHeight: "100vh",
    overflow: "visible"
  }}>

      {!isAdminView && !milanoClientView && (
        <ServiceExplanationCard
          serviceType={svcType}
          serviceColor={col}
        />
      )}

      {!isAdminView && <Step2TerritoryControlsPanel
          simplifiedMilano={milanoClientView}
          activeAreaTab={activeAreaTab}
          activeZoneId={data.activeZoneId}
          addressFullCoverageConfirmed={addressFullCoverageConfirmed}
          addressSearchError={addressSearchError}
          apiLoading={apiLoading}
          appendMunicipalityToActiveZone={appendMunicipalityToActiveZone}
          campaignZones={campaignZones}
          capSearchLoading={capSearchLoading}
          capSuggestions={capSuggestions}
          city={city}
          clearGeocodeSuggestions={() => { ++milanoSelectionRevisionRef.current; setGeocodeSuggestions([]); }}
          col={col}
          data={data}
          dropOpen={dropOpen}
          duplicateComuneNotice={duplicateComuneNotice}
          geocodeSuggestions={geocodeSuggestions}
          getCampaignZoneLabel={getCampaignZoneLabel}
          handleAddZone={handleAddZone}
          renamePointOfSale={renamePointOfSale}
          deletePointOfSale={deletePointOfSale}
          handleCapSelect={handleCapSelect}
          hasSearchPoint={hasSearchPoint}
          hasUnconfirmedAddressPoint={hasUnconfirmedAddressPoint}
          hiddenBoundaries={hiddenBoundaries}
          isAdminView={isAdminView}
          isBusinessStep2={isBusinessStep2}
          isMobile={isMobile}
          isMovementStep2={isMovementStep2}
          isNilAnalysis={isNilAnalysis}
          isRadiusMode={isRadiusMode}
          municipalityBoundary={municipalityBoundary}
          nilManualMode={nilManualMode}
          onBack={onBack}
          pendingAddMunicipality={pendingAddMunicipality}
          pill={pill}
          radiusAdvisoryData={radiusAdvisoryData}
          radiusKm={radiusKm}
          recommendedRadiusForSlider={recommendedRadiusForSlider}
          removeMunicipalityFromActiveZone={removeMunicipalityFromActiveZone}
          resetActiveZone={resetActiveZone}
          resolveMilanoCity={resolveMilanoCity}
          search={search}
          searchedLocation={searchedLocation}
          searchMode={searchMode}
          searchNominatimOnSubmit={searchNominatimOnSubmit}
          selectAddressPointInMilano={selectAddressPointInMilano}
          selectCampaignZone={selectCampaignZone}
          selectMilanoAsNil={selectMilanoAsNil}
          selectMunicipalityAsRadiusCenter={selectMunicipalityAsRadiusCenter}
          selectOperationalPoint={selectOperationalPoint}
          selectPrimaryMunicipality={selectPrimaryMunicipality}
          selectedCaps={selectedCaps}
          selectedComuni={selectedComuni}
          selectedSearchPoint={selectedSearchPoint}
          setAddressFullCoverageConfirmed={setAddressFullCoverageConfirmed}
          setAddressSearchError={setAddressSearchError}
          setCapDataMap={setCapDataMap}
          setCity={setCity}
          setCoverageDecision={setCoverageDecision}
          setCoverageStrategy={setCoverageStrategy}
          setData={setData}
          setDismissedAdvisoryRadius={setDismissedAdvisoryRadius}
          setDropOpen={setDropOpen}
          setHiddenBoundaries={setHiddenBoundaries}
          setPartialCoverageConfirmed={setPartialCoverageConfirmed}
          setPendingAddMunicipality={setPendingAddMunicipality}
          setSearch={setSearch}
          setSelected={setSelected}
          setSelectedCaps={setSelectedCaps}
          setSelectedComuni={setSelectedComuni}
          setSelectedSearchPoint={setSelectedSearchPoint}
          sharedCoveragePctText={sharedCoveragePctText}
          startManualPinSelection={startManualPinSelection}
          svcType={svcType}
          switchToCapMode={switchToCapMode}
          switchToComuneMode={switchToComuneMode}
          switchToRadiusMode={switchToRadiusMode}
          switchToNilMode={switchToNilMode}
          coverageMode={coverageMode}
          coverageAddress={coverageAddress}
          updateActiveRadius={updateActiveRadius}
          zonesInRadius={zonesInRadius}
        />}
      {!isAdminView && campaignZonesOverview.isMultiZone && campaignZonesOverview.hasOverlap && <div role="status" data-testid="step2-multizone-overlap-warning" style={{
        margin: "0 0 12px",
        padding: "10px 12px",
        borderRadius: 10,
        border: "1px solid rgba(251,191,36,.45)",
        background: "rgba(251,191,36,.08)",
        color: "#FDE68A",
        fontFamily: F.sans,
        fontSize: 12,
        lineHeight: 1.45
      }}>
          <strong>{campaignZonesOverview.overlaps.length} sovrapposizioni fra punti vendita.</strong> {campaignZonesOverview.overlaps.slice(0, 3).map(o => {
          const a = campaignZonesOverview.zones.find(z => z.id === o.zoneAId);
          const b = campaignZonesOverview.zones.find(z => z.id === o.zoneBId);
          return `${a?.name || "Punto vendita"} e ${b?.name || "Punto vendita"}${o.certainty === "certain" ? " si sovrappongono" : " condividono parte del territorio"}`;
        }).join("; ")}{campaignZonesOverview.overlaps.length > 3 ? `; e altre ${campaignZonesOverview.overlaps.length - 3} sovrapposizioni.` : "."} Le stime per singolo PV in questo Step sono preliminari. Nello Step 4 le famiglie vengono conteggiate una sola volta (unione dei raggi) e le aree comuni assegnate al PV più vicino, con possibilità di modifica manuale.
        </div>}

      {!isAdminView && svcType === "d2d" && campaignZonesOverview.isMultiZone && <div data-testid="step2-multi-pv-quote-plan" style={{ margin: "0 0 12px", padding: "12px", borderRadius: 10, border: "1px solid rgba(56,189,248,.4)", background: "rgba(56,189,248,.06)", fontFamily: F.sans, fontSize: 12, color: C.white }}>
        <strong>Famiglie uniche stimate · riepilogo preventivo Multi-PV</strong>
        {multiPvQuotePlan?.ready ? <>
          <p data-testid="step2-multi-pv-unique-families" style={{margin: "8px 0"}}><strong>{formatNumber(multiPvQuotePlan.totalFamilies, "—")} famiglie uniche</strong> · {formatNumber(campaignZonesOverview.totalQuantity, "—")} volantini</p>
          {multiPvQuotePlan.rows.map(row => <div key={row.id} data-testid="step2-multi-pv-quote-row" style={{display:"flex", flexWrap:"wrap", gap:6, justifyContent:"space-between", padding:"6px 0", borderTop:"1px solid rgba(255,255,255,.12)"}}>
            <span>{row.name}</span><strong>{formatNumber(row.families, "—")} famiglie uniche assegnate</strong>
          </div>)}
          <small>{multiPvQuotePlan.method}. Stesso piano dello Step 4 a parità di territori, raggi e assegnazioni. I KPI GIS del singolo PV restano stime preliminari ottenute con un metodo diverso, non la base da cui sottrarre le sovrapposizioni.</small>
        </> : <p style={{margin:"8px 0"}}>{multiPvQuotePlan ? "Famiglie uniche non determinabili: " + (multiPvQuotePlan.issues || []).slice(0,2).join(" · ") : "Completa e attendi l’analisi di tutti i punti vendita per ottenere il conteggio unico."}</p>}
      </div>}

      {/* ========================================================= */}
      {/* REPORT TERRITORIALE AVANZATO — dashboard modulare, service-adaptive */}
      {isAdminView && <Step2TerritorialReportSection
        aiAgg={aiAgg}
        areaMode={areaMode}
        b2bKpiZone={b2bKpiZone}
        businessMaterialPlan={businessMaterialPlan}
        businessOperationalPlan={businessOperationalPlan}
        businessRadiusRows={businessRadiusRows}
        coverageDecision={coverageDecision}
        d2dKpiZone={d2dKpiZone}
        effectiveDemoData={effectiveDemoData}
        fetchedPois={fetchedPois}
        h2hHotspotRadiusRows={h2hHotspotRadiusRows}
        isMobile={isMobile}
        isMovementStep2={isMovementStep2}
        isNilAnalysis={isNilAnalysis}
        isResidentialStep2={isResidentialStep2}
        manualFlyers={manualFlyers}
        omiInfo={omiInfo}
        omiReference={omiReference}
        operationalAdvice={operationalAdvice}
        operationalEstimate={operationalEstimate}
        pois={pois}
        printTerritorialReportPdf={printTerritorialReportPdf}
        radius={radius}
        requiredFlyers={requiredFlyers}
        selZones={selZones}
        selectCoverageQuantityDecision={selectCoverageQuantityDecision}
        selectedComuni={selectedComuni}
        selectedOperationalPois={selectedOperationalPois}
        serviceKpis={serviceKpis}
        setIsAdminView={setIsAdminView}
        step2CoverageFullLabel={step2CoverageFullLabel}
        step2TruthModel={step2TruthModel}
        step2ViewModel={step2ViewModel}
        territoryPluralLabel={territoryPluralLabel}
        transportState={transportState}
        updateManualFlyersQuantity={updateManualFlyersQuantity}
        zoneDensity={zoneDensity}
        zoneVerdict={zoneVerdict}
      />}
      {/* Section */}
      <div style={{
      display: "grid",
      gridTemplateColumns: isAdminView ? "1fr" : isMobile ? "1fr" : "minmax(0, 1fr) clamp(300px, 22vw, 340px)",
      gap: 16
    }}>
        {isAdminView ? null : <>

        {/* Section */}
        <div style={{
          display: "flex",
          flexDirection: "column",
          gap: 10
        }}>

          {/* MAPPA GRANDE — solo Vista Cliente. */}
          <Step2MapPanel
        simplifiedMilano={milanoClientView}
        containingNil={containingNil}
        focusedNil={focusedNil}
        activeLay={activeLay}
        activeMapLayers={activeMapLayers}
        apiData={apiData}
        boundaryKpisForMap={boundaryKpisForMap}
        city={city}
        civiciAvailable={civiciAvailable}
        civiciState={civiciState}
        col={col}
        data={data}
        dusafLanduse={dusafLanduse}
        focusedPoiId={focusedPoiId}
        focusedPoiNonce={focusedPoiNonce}
        gisLoading={gisLoading}
        coverageCalculating={step2CalculationInProgress}
        gisSlowConnection={gisSlowConnection}
        gisRetrying={apiIsRetrying}
        gisTimedOut={isGisFailed}
        onRetryGis={handleRetryGis}
        handleManualMapClick={handleManualMapClick}
        hasUnconfirmedAddressPoint={hasUnconfirmedAddressPoint}
        hiddenBoundaries={hiddenBoundaries}
        isAdminView={isAdminView}
        isBusinessStep2={isBusinessStep2}
        isComuneMode={isComuneMode}
        isMovementStep2={isMovementStep2}
        isNilAnalysis={isNilAnalysis}
        isNilManualMode={isNilManualMode}
        isRadiusMode={isRadiusMode}
        manualPinMode={manualPinMode}
        mapBasemap={mapBasemap}
        mapCityForStep2={mapCityForStep2}
        mapConfiniOn={mapConfiniOn}
        mapCoverageZones={mapCoverageZones}
        municipalityBoundary={municipalityBoundary}
        omiInfo={omiInfo}
        pois={pois}
        poiEmptySectorLabel={poiEmptySectorLabel}
        poiFetchFailed={poiFetchFailed}
        poiStaleAge={poiStaleAge}
        poiLoading={poiLoading}
        poiAssignments={poiAssignments}
        radius={radius}
        radiusKm={radiusKm}
        residentialRadiusRows={residentialRadiusRows}
        retryPoi={retryPoi}
        sectors={sectors}
        searchMode={searchMode}
        selected={selected}
        selectedSearchPoint={selectedSearchPoint}
        selectCampaignZone={selectCampaignZone}
        selZones={selZones}
        serviceKpis={serviceKpis}
        setActiveMapLayers={setActiveMapLayers}
        setManualPinMode={setManualPinMode}
        setMapBasemap={setMapBasemap}
        setMapConfiniOn={setMapConfiniOn}
        sharedCoveragePctText={sharedCoveragePctText}
        showTerritoryData={showTerritoryData}
        step1OperationalPoints={step1OperationalPoints}
        svcType={svcType}
        targetBusinessMeta={targetBusinessMeta}
        thMax={thMax}
        thMin={thMin}
        toggleZone={toggleNilZoneStable}
        togglePoiAssignment={togglePoiAssignment}
        viewMode={viewMode}
        zoneAllocationById={zoneAllocationById}
        zoneCoverageById={zoneCoverageById}
        zonesInRadius={zonesInRadius}
        zonesWithCoords={zonesWithCoords}
          />


          {milanoClientView && <MilanoCoverageModeChooser
            mode={milanoClientMode}
            address={coverageAddress || selectedSearchPoint}
            centerLabel={radiusCenterDisplayLabel}
            centerIsPreciseAddress={radiusCenterIsPreciseAddress}
            containingNil={containingNil || (coverageAddress?.nearestNilName ? { name: coverageAddress.nearestNilName } : null)}
            onChooseNil={chooseNilManualMode} onChooseRadius={switchToRadiusMode} onChooseComune={switchToComuneMode}
            radiusKm={radiusKm} onRadiusChange={updateActiveRadius} radiusDisabled={apiLoading}
            recommendedRadius={recommendedRadiusForSlider}
          ><MilanoNilSearch
            query={nilQuery}
            onQueryChange={setNilQuery}
            results={milanoNilSearchResults}
            poolStatus={nilSearchPoolStatus}
            poolSize={allMilanoNilRows.length}
            onRetry={handleRetryGis}
            onToggle={toggleNilZone}
            onFocusResult={focusNilSearchResult}
            contextLabel={city?.label || city?.name || "Milano"}
          />
            {selected.length > 0 && <div className="vp-milano-selected" aria-label="Quartieri selezionati">{selZones.filter(z => selected.includes(z.id)).map(z => <button type="button" key={z.id} onClick={() => toggleNilZone(z.id)} aria-label={`Rimuovi ${z.name}`}>{z.name} ×</button>)}</div>}
          </MilanoCoverageModeChooser>}

          {outsideMilanoGuidedView && <OutsideMilanoCoverageModeChooser
            mode={outsideMilanoMode}
            comuneLabel={(selectedComuni?.length || 0) > 1 ? "" : (selectedMunicipality || city?.label || city?.name || "")}
            onChooseComuni={switchToComuneMode}
            onChooseRadius={switchToRadiusMode}
          />}

          {!milanoClientView && !outsideMilanoAwaitingChoice && <SelectedZonesSummary
            selectedZones={selZones}
            onRemoveZone={(zoneId) => {
              if (selected && selected.length > 0) {
                setSelected(selected.filter(id => id !== zoneId));
              } else {
                toggleZone(zoneId);
              }
            }}
            totalFamilies={d2dKpiZone?.families || (selZones || []).reduce((sum, z) => sum + (z.families || 0), 0) || 0}
            recommendedFlyers={requiredFlyers || 0}
            currentQuantity={finalFlyersRounded || flyerQuantityFromStep1 || 0}
            coveragePercent={step2TruthModel?.coverage?.coverage_percent ?? (serviceKpis?.coverage || 0)}
            serviceType={svcType}
            serviceColor={col}
          />}

          <Step2PoiAssignmentPanel
        assignPoiToOperator={assignPoiToOperator}
        businessMaterialPlan={businessMaterialPlan}
        businessOperationalPlan={businessOperationalPlan}
        businessPoiCategoryCounts={businessPoiCategoryCounts}
        businessPoiFilter={businessPoiFilter}
        changeOperatorCountInStep2={changeOperatorCountInStep2}
        city={city}
        clearPoiAssignments={clearPoiAssignments}
        distributionTargetSelection={distributionTargetSelection}
        focusPoiRow={focusPoiRow}
        focusedPoiId={focusedPoiId}
        h2hPoiCategoryCounts={h2hPoiCategoryCounts}
        h2hPoiFilter={h2hPoiFilter}
        isBusinessStep2={isBusinessStep2}
        isMobile={isMobile}
        isMovementStep2={isMovementStep2}
        operatorCountForPoiAssignment={operatorCountForPoiAssignment}
        operatorSchedules={operatorSchedules}
        poiAssignments={poiAssignments}
        poiComuneResolver={poiComuneResolver}
        poiListSearch={poiListSearch}
        poiRequestFailed={poiRequestFailed}
        poiLoading={poiLoading}
        pois={pois}
        rebalanceSelectedPois={rebalanceSelectedPois}
        retryPoi={retryPoi}
        selectAndBalanceAllPois={selectAndBalanceAllPois}
        selectedOperationalPois={selectedOperationalPois}
        setBusinessPoiFilter={setBusinessPoiFilter}
        setH2hPoiFilter={setH2hPoiFilter}
        setPoiListSearch={setPoiListSearch}
        togglePoiAssignment={togglePoiAssignment}
        updateOperatorScheduleInStep2={updateOperatorScheduleInStep2}
        updatePoiCopies={updatePoiCopies}
        visiblePoisForAssignment={visiblePoisForAssignment}
      />
      {!milanoClientView && <Step2CapPanel
        businessMetrics={businessMetrics}
        capDataMap={capDataMap}
        col={col}
        flyerQuantityFromStep1={flyerQuantityFromStep1}
        h2hMetrics={h2hMetrics}
        isBusinessStep2={isBusinessStep2}
        isMobile={isMobile}
        isMovementStep2={isMovementStep2}
        isNilAnalysis={isNilAnalysis}
        isResidentialStep2={isResidentialStep2}
        searchMode={searchMode}
        selZones={selZones}
        selectedCaps={selectedCaps}
        setCapDataMap={setCapDataMap}
        setSelectedCaps={setSelectedCaps}
        setShowClientZoneDetails={setShowClientZoneDetails}
        setZoneListSort={setZoneListSort}
        showClientZoneDetails={showClientZoneDetails}
        showTerritoryData={showTerritoryData}
        sortedResidentialZones={sortedResidentialZones}
        territoryPluralLabel={territoryPluralLabel}
        zCap={zCap}
        zoneAllocationById={zoneAllocationById}
        zoneListSort={zoneListSort}
        zoneListSourceCount={zoneListSourceCount}
        zonesInRadius={zonesInRadius}
      />}
          <MilanoGuidance
            visible={milanoUxVisible && !milanoClientView}
            isMobile={isMobile}
            isRadiusMode={isRadiusMode}
            isCapMode={isCapMode}
            nilManualMode={nilManualMode}
            isMilanoCompletoMode={isMilanoComuneCollapsible}
            availableNilCount={milanoNilStats.available}
            intersectedNilCount={intersectedNils.length}
            selectedNilCount={selectedNils.length}
            externalComuniCount={intersectedExternalComuni.length}
            externalComuniNames={intersectedExternalComuni.map(c => c.name)}
            nilStats={milanoNilStats}
            zonesAllocation={zonesAllocation}
            allocationMode={allocationMode}
            firstAllocationZoneName={zonesAllocation[0]?.name || ""}
            quantity={Number(flyerQuantityFromStep1) || allocationFlyers || null}
            coveragePct={Number.isFinite(Number(serviceKpis?.coverage)) ? Number(serviceKpis.coverage) : null}
            lowCoverage={milanoLowCoverage}
            onShowNil={enterNilManualMode}
            onUseRadius={switchToRadiusMode}
            onKeepMilanoComplete={switchToComuneMode}
            addressPoint={selectedSearchPoint?.type === "address" ? selectedSearchPoint : null}
            coverageAddress={coverageAddress}
            containingNil={containingNil}
            selected={selected}
            onToggleZone={toggleZone}
          />
          {!milanoClientView && !outsideMilanoAwaitingChoice && renderComunePanel()}

        </div>

        {milanoClientView ? <MilanoTerritorySummary
          mode={milanoClientMode} hasSelection={milanoClientHasSelection}
          radiusKm={radiusKm} radiusMunicipalities={radiusMunicipalityRows} radiusNils={intersectedNils}
          zoneLabel={milanoClientMode === "nil" && selected.length ? selZones.filter(z => selected.includes(z.id)).map(z => z.name).join(", ") : (city?.label || city?.name || "Milano")}
          viewModel={step2ViewModel} truthModel={step2TruthModel} quantity={finalFlyersRounded}
          coverageLabel={step2CoverageFullLabel} areaLabel={residentialMainOutputsNormalized.find(item => /area|superficie/i.test(item.l))?.v ? `${residentialMainOutputsNormalized.find(item => /area|superficie/i.test(item.l)).v} ${residentialMainOutputsNormalized.find(item => /area|superficie/i.test(item.l)).u || ""}` : "Dato non disponibile"}
          loading={step2CalculationInProgress} failed={isGisFailed || territorialDataUnavailable} onRetry={handleRetryGis}
          coverageDecisionRequired={coverageDecisionRequired} coverageDecision={coverageDecision}
          availableFlyers={availableFlyers} requiredFlyers={requiredFlyers} manualFlyers={manualFlyers}
          isCoverageDecisionValid={isCoverageDecisionValid} onQuantityDecision={selectCoverageQuantityDecision} onManualQuantity={updateManualFlyersQuantity}
          nilResidual={{ active: residualDecisionPending, proposal: nilResidualProposal, strategy: coverageStrategy, onChoose: chooseResidualStrategy }}
          advancedContent={renderComunePanel()} onOpenReport={() => setIsAdminView(true)}
          actions={{ step2ZonesReady, coverageDecisionReady: coverageDecisionReady || step2ConfigReady, canContinueCalendar, handleNext, col, continueLabel, operationalSelectionReady, isMovementStep2, isBusinessStep2 }}
        /> : <Step2SummaryPanel hasTerritoryContext={Boolean(city)}
          activeCampaignZone={activeCampaignZone}
          activePointOfSaleName={campaignZones.length > 1 && activeCampaignZone ? getPointOfSaleName(activeCampaignZone, Math.max(0, campaignZones.findIndex(z => z.id === activeCampaignZone.id))) : null}
          areaMode={areaMode}
          businessMaterialPlan={businessMaterialPlan}
          businessOperationalPlan={businessOperationalPlan}
          canContinueCalendar={canContinueCalendar}
          col={col}
          continueLabel={continueLabel}
          step2ConfigReady={step2ConfigReady}
          coverageDecisionReady={isMovementStep2 || coverageDecisionReady}
          finalFlyersRounded={finalFlyersRounded}
          h2hMainOutputs={h2hMainOutputs}
          handleNext={handleNext}
          hasUnconfirmedAddressPoint={hasUnconfirmedAddressPoint}
          isBusinessStep2={isBusinessStep2}
          isMobile={isMobile}
          isMovementStep2={isMovementStep2}
          isResidentialStep2={isResidentialStep2}
          missingFlyers={missingFlyers}
          operationalSelectionReady={operationalSelectionReady}
          pois={pois}
          radius={radius}
          radiusKm={radiusKm}
          residentialMainOutputsNormalized={residentialMainOutputsNormalized}
          selZones={selZones}
          selectedOperationalPois={selectedOperationalPois}
          setIsAdminView={setIsAdminView}
          showTerritoryData={showTerritoryData}
          step2CoverageFullLabel={step2CoverageFullLabel}
          step2CoveragePctLabel={step2CoveragePctLabel}
          step2RequirementContextLabel={step2RequirementContextLabel}
          step2TruthModel={step2TruthModel}
          step2ViewModel={step2ViewModel}
          step2ZonesReady={step2ZonesReady}
          transportState={transportState}
          zonesInRadius={zonesInRadius}
        />}
        </>}
      </div>
    </div>;
}
